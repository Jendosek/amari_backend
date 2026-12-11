import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '../generated/prisma/client';

export class AdminProductImage {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() url: string;
  @ApiProperty() publicId: string;
}

export class AdminProductVariant {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'M' }) size: string;
  @ApiProperty({ example: 'AM-DRESS-BLK-M' }) sku: string;
  @ApiProperty({ example: 10 }) stock: number;
}

export class AdminProductColor {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ example: 'Чорний' }) name: string;
  @ApiProperty({ example: '#1A1A1A' }) hex: string;
  @ApiProperty({ type: () => [AdminProductImage] }) images: AdminProductImage[];
  @ApiProperty({ type: () => [AdminProductVariant] })
  variants: AdminProductVariant[];
}

export class AdminProductResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: String, nullable: true }) composition: string | null;
  @ApiProperty({ type: String, nullable: true }) care: string | null;
  @ApiProperty({ format: 'uuid' }) categoryId: string;
  @ApiProperty({ description: 'Kopecks', example: 129900 }) price: number;
  @ApiProperty({ type: Number, nullable: true, description: 'Kopecks' })
  oldPrice: number | null;
  @ApiProperty({ description: 'oldPrice > price' }) isSale: boolean;
  @ApiProperty() isNew: boolean;
  @ApiProperty() isBestseller: boolean;
  @ApiProperty({ description: 'false = archived' }) isActive: boolean;
  @ApiProperty() createdAt: Date;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: () => [AdminProductColor] }) colors: AdminProductColor[];
}

export const ADMIN_PRODUCT_INCLUDE = {
  colors: {
    orderBy: { sortOrder: 'asc' },
    include: {
      images: { orderBy: { sortOrder: 'asc' } },
      variants: { orderBy: { sortOrder: 'asc' } },
    },
  },
} satisfies Prisma.ProductInclude;

export type AdminProductEntity = Prisma.ProductGetPayload<{
  include: typeof ADMIN_PRODUCT_INCLUDE;
}>;

export function toAdminProduct(p: AdminProductEntity): AdminProductResponse {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    composition: p.composition,
    care: p.care,
    categoryId: p.categoryId,
    price: p.price,
    oldPrice: p.oldPrice,
    isSale: p.oldPrice !== null && p.oldPrice > p.price,
    isNew: p.isNew,
    isBestseller: p.isBestseller,
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    colors: p.colors.map((c) => ({
      id: c.id,
      name: c.name,
      hex: c.hex,
      images: c.images.map(({ id, url, publicId }) => ({ id, url, publicId })),
      variants: c.variants.map(({ id, size, sku, stock }) => ({
        id,
        size,
        sku,
        stock,
      })),
    })),
  };
}

export class AdminProductListItem {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() name: string;
  @ApiProperty() slug: string;
  @ApiProperty({ format: 'uuid' }) categoryId: string;
  @ApiProperty({ description: 'Kopecks' }) price: number;
  @ApiProperty({ type: Number, nullable: true }) oldPrice: number | null;
  @ApiProperty() isNew: boolean;
  @ApiProperty() isBestseller: boolean;
  @ApiProperty() isActive: boolean;
  @ApiProperty({ type: String, nullable: true, description: 'First photo' })
  mainImageUrl: string | null;
  @ApiProperty({ description: 'Sum of stock over all sizes and colors' })
  totalStock: number;
  @ApiProperty() updatedAt: Date;
}

export class AdminProductListResponse {
  @ApiProperty({ type: () => [AdminProductListItem] })
  items: AdminProductListItem[];
  @ApiProperty({ example: 42 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
}

export function toAdminListItem(p: AdminProductEntity): AdminProductListItem {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    categoryId: p.categoryId,
    price: p.price,
    oldPrice: p.oldPrice,
    isNew: p.isNew,
    isBestseller: p.isBestseller,
    isActive: p.isActive,
    mainImageUrl: p.colors[0]?.images[0]?.url ?? null,
    totalStock: p.colors
      .flatMap((c) => c.variants)
      .reduce((sum, v) => sum + v.stock, 0),
    updatedAt: p.updatedAt,
  };
}