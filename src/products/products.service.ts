import {
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma/client';
import { slugify } from '../common/slug';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProductDto, ProductColorInput } from './dto/create-product';
import {
    ADMIN_PRODUCT_INCLUDE,
    AdminProductEntity,
} from './product-admin-response';
import { assertValidColors, assertValidPrices } from './product-rules';
import { toSkipTake } from '../common/dto/pagination-query.dto';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { AdminProductsQueryDto } from './dto/admin-products-query.dto';
import { UpdateProductDto } from './dto/update-product';

@Injectable()
export class ProductsService {
    private readonly imageFolder: string;

    constructor(
        private readonly prisma: PrismaService,
        private readonly cloudinary: CloudinaryService,
        config: ConfigService,
    ) {
        this.imageFolder = config.getOrThrow<string>('CLOUDINARY_FOLDER');
    }

    async create(dto: CreateProductDto): Promise<AdminProductEntity> {
        await this.assertCategoryExists(dto.categoryId);
        assertValidPrices(dto.price, dto.oldPrice);
        const skus = assertValidColors(dto.colors, this.imageFolder);
        await this.assertSkusFree(skus);

        const slug = dto.slug
            ? await this.assertSlugFree(dto.slug)
            : await this.generateSlug(dto.name);

        try {
            return await this.prisma.product.create({
                data: {
                    name: dto.name,
                    slug,
                    description: dto.description,
                    composition: dto.composition ?? null,
                    care: dto.care ?? null,
                    categoryId: dto.categoryId,
                    price: dto.price,
                    oldPrice: dto.oldPrice ?? null,
                    isNew: dto.isNew ?? false,
                    isBestseller: dto.isBestseller ?? false,
                    isActive: dto.isActive ?? true,
                    colors: { create: dto.colors.map(toColorCreate) },
                },
                include: ADMIN_PRODUCT_INCLUDE,
            });
        } catch (error) {
            throw this.mapUniqueViolation(error);
        }
    }

    async findOneForAdmin(id: string): Promise<AdminProductEntity> {
        const product = await this.prisma.product.findUnique({
            where: { id },
            include: ADMIN_PRODUCT_INCLUDE,
        });
        if (!product) {
            throw new NotFoundException('Product not found');
        }
        return product;
    }

    async findAllForAdmin(query: AdminProductsQueryDto) {
        const where: Prisma.ProductWhereInput = {
            categoryId: query.categoryId,
            isActive: query.isActive,
            ...(query.search && {
                OR: [
                    { name: { contains: query.search, mode: 'insensitive' } },
                    { colors: { some: { variants: { some: { sku: query.search } } } } },
                ],
            }),
        };

        const [items, total] = await this.prisma.$transaction([
            this.prisma.product.findMany({
                where,
                include: ADMIN_PRODUCT_INCLUDE,
                orderBy: { updatedAt: 'desc' },
                ...toSkipTake(query),
            }),
            this.prisma.product.count({ where }),
        ]);

        return { items, total, page: query.page, limit: query.limit };
    }

    async update(id: string, dto: UpdateProductDto): Promise<AdminProductEntity> {
        const current = await this.findOneForAdmin(id);

        if (dto.categoryId) {
            await this.assertCategoryExists(dto.categoryId);
        }
        assertValidPrices(
            dto.price ?? current.price,
            dto.oldPrice !== undefined ? dto.oldPrice : current.oldPrice,
        );
        if (dto.colors) {
            const skus = assertValidColors(dto.colors, this.imageFolder);
            await this.assertSkusFree(skus, id);
        }
        const slug =
            dto.slug !== undefined
                ? await this.assertSlugFree(dto.slug, id)
                : undefined;

        const { colors, ...fields } = dto;
        try {
            await this.prisma.$transaction(async (tx) => {
                await tx.product.update({ where: { id }, data: { ...fields, slug } });
                if (colors) {
                    await syncColors(tx, current, colors);
                }
            });
        } catch (error) {
            throw this.mapUniqueViolation(error);
        }

        if (colors) {
            const kept = new Set(
                colors.flatMap((c) => c.images.map((image) => image.publicId)),
            );
            const removed = current.colors
                .flatMap((c) => c.images)
                .filter((image) => !kept.has(image.publicId));
            await Promise.all(
                removed.map((image) => this.cloudinary.deleteImage(image.publicId)),
            );
        }

        return this.findOneForAdmin(id);
    }

    private async assertCategoryExists(categoryId: string): Promise<void> {
        const exists = await this.prisma.category.count({
            where: { id: categoryId },
        });
        if (!exists) {
            throw new NotFoundException('Category not found');
        }
    }

    private async assertSkusFree(
        skus: string[],
        exceptProductId?: string,
    ): Promise<void> {
        const taken = await this.prisma.productVariant.findMany({
            where: {
                sku: { in: skus },
                ...(exceptProductId && {
                    color: { productId: { not: exceptProductId } },
                }),
            },
            select: { sku: true },
        });
        if (taken.length > 0) {
            throw new ConflictException(
                `SKU already used by another product: ${taken.map((v) => v.sku).join(', ')}`,
            );
        }
    }

    private async assertSlugFree(
        slug: string,
        exceptId?: string,
    ): Promise<string> {
        const existing = await this.prisma.product.findUnique({ where: { slug } });
        if (existing && existing.id !== exceptId) {
            throw new ConflictException('Slug is already taken');
        }
        return slug;
    }

    private async generateSlug(name: string): Promise<string> {
        const base = slugify(name) || 'product';
        let slug = base;
        for (let n = 2; await this.prisma.product.count({ where: { slug } }); n++) {
            slug = `${base}-${n}`;
        }
        return slug;
    }

    private mapUniqueViolation(error: unknown): unknown {
        if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002'
        ) {
            return new ConflictException('Slug or SKU is already taken');
        }
        return error;
    }
}

async function syncColors(
  tx: Prisma.TransactionClient,
  current: AdminProductEntity,
  colors: ProductColorInput[],
): Promise<void> {
  const keptSkus = new Set(colors.flatMap((c) => c.variants.map((v) => v.sku)));
  const keptColorNames = new Set(colors.map((c) => c.name.toLowerCase()));

  await tx.productVariant.deleteMany({
    where: { color: { productId: current.id }, sku: { notIn: [...keptSkus] } },
  });
  await tx.productColor.deleteMany({
    where: {
      productId: current.id,
      id: {
        in: current.colors
          .filter((c) => !keptColorNames.has(c.name.toLowerCase()))
          .map((c) => c.id),
      },
    },
  });

  const existingBySku = new Map(
    current.colors.flatMap((c) => c.variants).map((v) => [v.sku, v]),
  );
  for (const variant of existingBySku.values()) {
    if (keptSkus.has(variant.sku)) {
      await tx.productVariant.update({
        where: { id: variant.id },
        data: { size: `~${variant.id}` },
      });
    }
  }

  const existingColors = new Map(
    current.colors.map((c) => [c.name.toLowerCase(), c]),
  );
  for (const [index, color] of colors.entries()) {
    const existing = existingColors.get(color.name.toLowerCase());
    if (!existing) {
      await tx.productColor.create({
        data: { ...toColorCreate(color, index), productId: current.id },
      });
      continue;
    }

    await tx.productColor.update({
      where: { id: existing.id },
      data: {
        name: color.name,
        hex: color.hex.toUpperCase(),
        sortOrder: index,
      },
    });

    await tx.productImage.deleteMany({ where: { colorId: existing.id } });
    await tx.productImage.createMany({
      data: color.images.map((image, i) => ({
        colorId: existing.id,
        url: image.url,
        publicId: image.publicId,
        sortOrder: i,
      })),
    });

    for (const [i, variant] of color.variants.entries()) {
      const data = {
        colorId: existing.id,
        size: variant.size,
        stock: variant.stock,
        sortOrder: i,
      };
      const known = existingBySku.get(variant.sku);
      await (known
        ? tx.productVariant.update({ where: { id: known.id }, data })
        : tx.productVariant.create({ data: { ...data, sku: variant.sku } }));
    }
  }
}

export function toColorCreate(
    color: ProductColorInput,
    index: number,
): Prisma.ProductColorCreateWithoutProductInput {
    return {
        name: color.name,
        hex: color.hex.toUpperCase(),
        sortOrder: index,
        images: {
            create: color.images.map((image, i) => ({
                url: image.url,
                publicId: image.publicId,
                sortOrder: i,
            })),
        },
        variants: {
            create: color.variants.map((variant, i) => ({
                size: variant.size,
                sku: variant.sku,
                stock: variant.stock,
                sortOrder: i,
            })),
        },
    };
}