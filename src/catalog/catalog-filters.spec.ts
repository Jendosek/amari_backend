import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  buildCatalogWhere,
  catalogOrderBy,
  compareSizes,
  effectiveSort,
} from './catalog-filters';
import { CatalogQueryDto, CatalogSort } from './dto/catalog-query';

const parse = (raw: Record<string, unknown>) =>
  plainToInstance(CatalogQueryDto, raw);

describe('CatalogQueryDto', () => {
  it('has defaults: first page of 20', () => {
    const query = parse({});

    expect(query).toMatchObject({ page: 1, limit: 20 });
    expect(validateSync(query)).toEqual([]);
  });

  it('turns query strings into lists, numbers and booleans', () => {
    const query = parse({
      sizes: ' S,M ,,S',
      colors: ['Чорний', 'Білий,Сірий'],
      priceMin: '50000',
      sale: 'true',
      new: 'false',
    });

    expect(validateSync(query)).toEqual([]);
    expect(query).toMatchObject({
      sizes: ['S', 'M'],
      colors: ['Чорний', 'Білий', 'Сірий'],
      priceMin: 50000,
      sale: true,
      new: false,
    });
  });

  it.each([
    { sort: 'cheap' },
    { sale: 'yes' },
    { priceMin: '-1' },
    { category: 'Жінки' },
    { search: '   ' },
    { search: 'с' },
  ])('rejects %j', (raw) => {
    expect(validateSync(parse(raw)).length).toBeGreaterThan(0);
  });
});

describe('buildCatalogWhere', () => {
  it('always hides archived products', () => {
    expect(buildCatalogWhere(parse({}))).toEqual({ isActive: true });
  });

  it('limits to the category and to products found by search', () => {
    const scope = { categoryIds: ['c1', 'c2'], searchIds: ['p1'] };

    expect(buildCatalogWhere(parse({}), scope)).toEqual({
      isActive: true,
      categoryId: { in: ['c1', 'c2'] },
      id: { in: ['p1'] },
    });
  });

  it('applies price range and labels', () => {
    const where = buildCatalogWhere(
      parse({ priceMax: '100000', sale: 'true', bestseller: 'true' }),
    );

    expect(where).toMatchObject({
      price: { gte: undefined, lte: 100000 },
      oldPrice: { not: null },
      isBestseller: true,
    });
  });

  it('sale=false means without a discount', () => {
    expect(buildCatalogWhere(parse({ sale: 'false' })).oldPrice).toBeNull();
  });

  it('matches size and color within the same color', () => {
    const where = buildCatalogWhere(parse({ sizes: 'M', colors: 'Чорний' }));

    expect(where.colors).toEqual({
      some: {
        name: { in: ['Чорний'], mode: 'insensitive' },
        variants: {
          some: { size: { in: ['M'], mode: 'insensitive' }, stock: { gt: 0 } },
        },
      },
    });
  });
});

describe('effectiveSort', () => {
  it('orders search results by relevance unless a sort is picked', () => {
    expect(effectiveSort(parse({ search: 'сукня' }))).toBe('relevance');
    expect(effectiveSort(parse({ search: 'сукня', sort: 'price_asc' }))).toBe(
      'price_asc',
    );
  });

  it('falls back to newest without search', () => {
    expect(effectiveSort(parse({}))).toBe('newest');
    expect(effectiveSort(parse({ sort: 'relevance' }))).toBe('newest');
    expect(effectiveSort(parse({ sort: 'popular' }))).toBe('popular');
  });
});

describe('catalogOrderBy', () => {
  it.each(Object.values(CatalogSort))(
    '%s ends with id for a stable order',
    (sort) => {
      const order = catalogOrderBy(sort);
      expect(Object.keys(order[order.length - 1])).toEqual(['id']);
    },
  );

  it('sorts popular by popularity', () => {
    expect(catalogOrderBy(CatalogSort.POPULAR)[0]).toEqual({
      popularity: 'desc',
    });
  });
});

describe('compareSizes', () => {
  it('orders letters, then numbers, then the rest', () => {
    const sizes = ['42', 'XL', 'One size', 'S', '36', 'xs', '38,5', 'M'];

    expect(sizes.sort(compareSizes)).toEqual([
      'xs',
      'S',
      'M',
      'XL',
      '36',
      '38,5',
      '42',
      'One size',
    ]);
  });
});