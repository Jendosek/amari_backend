import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '../generated/prisma/client';

export class CatalogColorSwatch {
  @ApiProperty({ example: 'Чорний' }) name: string;
  @ApiProperty({ example: '#1A1A1A' }) hex: string;
  @ApiProperty({
    type: String,
    nullable: true,
    description: 'First photo of this color, for switching the card',
  })
  imageUrl: string | null;
}

export class CatalogProductCard {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Сукня міді з льону' }) name: string;
  @ApiProperty({ example: 'suknia-midi-z-lonu' }) slug: string;
  @ApiProperty({ example: 129900, description: 'In kopecks' }) price: number;
  @ApiProperty({ type: Number, nullable: true, example: 159900 })
  oldPrice: number | null;
  @ApiProperty() isSale: boolean;
  @ApiProperty() isNew: boolean;
  @ApiProperty() isBestseller: boolean;
  @ApiProperty({
    type: [String],
    description: 'Up to 2 photos of the first color: main and on hover',
  })
  images: string[];
  @ApiProperty({ type: () => [CatalogColorSwatch] })
  colors: CatalogColorSwatch[];
  @ApiProperty({ description: 'false = every size is sold out' })
  inStock: boolean;
  @ApiProperty({ description: 'Always false for a guest' })
  inWishlist: boolean;
}

export class CatalogProductListResponse {
  @ApiProperty({ type: () => [CatalogProductCard] })
  items: CatalogProductCard[];
  @ApiProperty({ example: 42 }) total: number;
  @ApiProperty({ example: 1 }) page: number;
  @ApiProperty({ example: 20 }) limit: number;
}

export class CatalogFilterColor {
  @ApiProperty({ example: 'Чорний' }) name: string;
  @ApiProperty({ example: '#1A1A1A' }) hex: string;
}

export class CatalogFiltersResponse {
  @ApiProperty({ type: [String], example: ['XS', 'S', 'M', 'L'] })
  sizes: string[];
  @ApiProperty({ type: () => [CatalogFilterColor] })
  colors: CatalogFilterColor[];
  @ApiProperty({ type: Number, nullable: true, example: 49900 })
  priceMin: number | null;
  @ApiProperty({ type: Number, nullable: true, example: 259900 })
  priceMax: number | null;
}

export const CATALOG_CARD_SELECT = {
  id: true,
  name: true,
  slug: true,
  price: true,
  oldPrice: true,
  isNew: true,
  isBestseller: true,
  colors: {
    orderBy: { sortOrder: 'asc' },
    select: {
      name: true,
      hex: true,
      images: { orderBy: { sortOrder: 'asc' }, take: 2, select: { url: true } },
      variants: { where: { stock: { gt: 0 } }, take: 1, select: { id: true } },
    },
  },
} satisfies Prisma.ProductSelect;

export type CatalogCardEntity = Prisma.ProductGetPayload<{
  select: typeof CATALOG_CARD_SELECT;
}>;

export function toCatalogCard(
  p: CatalogCardEntity,
  wishlist: ReadonlySet<string> = new Set(),
): CatalogProductCard {
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    price: p.price,
    oldPrice: p.oldPrice,
    isSale: p.oldPrice !== null,
    isNew: p.isNew,
    isBestseller: p.isBestseller,
    images: p.colors[0]?.images.map((image) => image.url) ?? [],
    colors: p.colors.map((c) => ({
      name: c.name,
      hex: c.hex,
      imageUrl: c.images[0]?.url ?? null,
    })),
    inStock: p.colors.some((c) => c.variants.length > 0),
    inWishlist: wishlist.has(p.id),
  };
}

// ---------- Product page ----------

export const LOW_STOCK_THRESHOLD = 3;

export enum Availability {
  IN_STOCK = 'in_stock',
  LOW = 'low',
  OUT = 'out',
}

export function toAvailability(stock: number): Availability {
  if (stock <= 0) return Availability.OUT;
  if (stock <= LOW_STOCK_THRESHOLD) return Availability.LOW;
  return Availability.IN_STOCK;
}

export class CatalogBreadcrumb {
  @ApiProperty({ example: 'Сукні' }) name: string;
  @ApiProperty({ example: 'zhinky-sukni' }) slug: string;
}

export class CatalogSize {
  @ApiProperty({ description: 'Variant id: this is what goes to the cart' })
  id: string;
  @ApiProperty({ example: 'M' }) size: string;
  @ApiProperty({ enum: Availability, example: Availability.IN_STOCK })
  availability: Availability;
}

export class CatalogColorDetails {
  @ApiProperty({ example: 'Чорний' }) name: string;
  @ApiProperty({ example: '#1A1A1A' }) hex: string;
  @ApiProperty({ type: [String] }) images: string[];
  @ApiProperty({ type: () => [CatalogSize] }) sizes: CatalogSize[];
}

export class CatalogProductDetails {
  @ApiProperty() id: string;
  @ApiProperty({ example: 'Сукня міді з льону' }) name: string;
  @ApiProperty({ example: 'suknia-midi-z-lonu' }) slug: string;
  @ApiProperty() description: string;
  @ApiProperty({ type: String, nullable: true }) composition: string | null;
  @ApiProperty({ type: String, nullable: true }) care: string | null;
  @ApiProperty({ example: 129900, description: 'In kopecks' }) price: number;
  @ApiProperty({ type: Number, nullable: true, example: 159900 })
  oldPrice: number | null;
  @ApiProperty() isSale: boolean;
  @ApiProperty() isNew: boolean;
  @ApiProperty() isBestseller: boolean;
  @ApiProperty({
    type: () => [CatalogBreadcrumb],
    description: 'From the top category down: Жінки → Сукні',
  })
  breadcrumbs: CatalogBreadcrumb[];
  @ApiProperty({ type: () => [CatalogColorDetails] })
  colors: CatalogColorDetails[];
  @ApiProperty() inStock: boolean;
  @ApiProperty({ description: 'Always false for a guest' })
  inWishlist: boolean;
}

export const CATALOG_DETAILS_SELECT = {
  id: true,
  name: true,
  slug: true,
  description: true,
  composition: true,
  care: true,
  price: true,
  oldPrice: true,
  isNew: true,
  isBestseller: true,
  category: {
    select: {
      name: true,
      slug: true,
      parent: { select: { name: true, slug: true } },
    },
  },
  colors: {
    orderBy: { sortOrder: 'asc' },
    select: {
      name: true,
      hex: true,
      images: { orderBy: { sortOrder: 'asc' }, select: { url: true } },
      variants: {
        orderBy: { sortOrder: 'asc' },
        select: { id: true, size: true, stock: true },
      },
    },
  },
} satisfies Prisma.ProductSelect;

export type CatalogDetailsEntity = Prisma.ProductGetPayload<{
  select: typeof CATALOG_DETAILS_SELECT;
}>;

export function toCatalogDetails(
  p: CatalogDetailsEntity,
  inWishlist: boolean,
): CatalogProductDetails {
  const { parent, ...category } = p.category;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    description: p.description,
    composition: p.composition,
    care: p.care,
    price: p.price,
    oldPrice: p.oldPrice,
    isSale: p.oldPrice !== null,
    isNew: p.isNew,
    isBestseller: p.isBestseller,
    breadcrumbs: parent ? [parent, category] : [category],
    colors: p.colors.map((c) => ({
      name: c.name,
      hex: c.hex,
      images: c.images.map((image) => image.url),
      sizes: c.variants.map((v) => ({
        id: v.id,
        size: v.size,
        availability: toAvailability(v.stock),
      })),
    })),
    inStock: p.colors.some((c) => c.variants.some((v) => v.stock > 0)),
    inWishlist,
  };
}