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

export function toCatalogCard(p: CatalogCardEntity): CatalogProductCard {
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
  };
}