import { Prisma } from '../generated/prisma/client';
import { CatalogQueryDto, CatalogSort } from './dto/catalog-query';

export interface CatalogScope {
  categoryIds?: string[];
  searchIds?: string[];
}

export const IN_STOCK: Prisma.ProductWhereInput = {
  colors: { some: { variants: { some: { stock: { gt: 0 } } } } },
};

export function buildScopeWhere(scope: CatalogScope): Prisma.ProductWhereInput {
  return {
    isActive: true,
    ...(scope.categoryIds && { categoryId: { in: scope.categoryIds } }),
    ...(scope.searchIds && { id: { in: scope.searchIds } }),
  };
}

export function buildCatalogWhere(
  query: CatalogQueryDto,
  scope: CatalogScope = {},
): Prisma.ProductWhereInput {
  const where: Prisma.ProductWhereInput = buildScopeWhere(scope);

  if (query.priceMin !== undefined || query.priceMax !== undefined) {
    where.price = { gte: query.priceMin, lte: query.priceMax };
  }
  if (query.sale !== undefined) {
    where.oldPrice = query.sale ? { not: null } : null;
  }
  if (query.new !== undefined) where.isNew = query.new;
  if (query.bestseller !== undefined) where.isBestseller = query.bestseller;

  if (query.sizes?.length || query.colors?.length) {
    where.colors = {
      some: {
        ...(query.colors?.length && {
          name: { in: query.colors, mode: 'insensitive' },
        }),
        ...(query.sizes?.length && {
          variants: {
            some: {
              size: { in: query.sizes, mode: 'insensitive' },
              stock: { gt: 0 },
            },
          },
        }),
      },
    };
  }

  return where;
}

export function effectiveSort(query: CatalogQueryDto): CatalogSort {
  if (!query.search) {
    return query.sort && query.sort !== CatalogSort.RELEVANCE
      ? query.sort
      : CatalogSort.NEWEST;
  }
  return query.sort ?? CatalogSort.RELEVANCE;
}

export function catalogOrderBy(
  sort: CatalogSort,
): Prisma.ProductOrderByWithRelationInput[] {
  switch (sort) {
    case CatalogSort.PRICE_ASC:
      return [{ price: 'asc' }, { id: 'asc' }];
    case CatalogSort.PRICE_DESC:
      return [{ price: 'desc' }, { id: 'desc' }];
    case CatalogSort.POPULAR:
      return [{ popularity: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }];
    default:
      return [{ createdAt: 'desc' }, { id: 'desc' }];
  }
}

const LETTER_SIZES = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

export function compareSizes(a: string, b: string): number {
  const rank = (size: string): [number, number, string] => {
    const letter = LETTER_SIZES.indexOf(size.toUpperCase());
    if (letter !== -1) return [0, letter, ''];
    const numeric = Number(size.replace(',', '.'));
    if (!Number.isNaN(numeric)) return [1, numeric, ''];
    return [2, 0, size.toLowerCase()];
  };
  const [groupA, valueA, textA] = rank(a);
  const [groupB, valueB, textB] = rank(b);
  return groupA - groupB || valueA - valueB || textA.localeCompare(textB);
}