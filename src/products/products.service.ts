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

@Injectable()
export class ProductsService {
  private readonly imageFolder: string;

  constructor(
    private readonly prisma: PrismaService,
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