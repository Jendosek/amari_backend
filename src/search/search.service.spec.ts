import { PrismaService } from '../prisma/prisma.service';
import { SearchService } from './search.service';

describe('SearchService', () => {
  const prisma = {
    $transaction: jest.fn(),
    $queryRaw: jest.fn(),
    product: { findMany: jest.fn() },
  };
  const service = new SearchService(prisma as unknown as PrismaService);

  afterEach(() => jest.clearAllMocks());

  it('does not query the database when the query has no words', async () => {
    await expect(service.findProductIds('!! %')).resolves.toEqual([]);
    await expect(service.suggest('- -')).resolves.toEqual({
      products: [],
      categories: [],
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('keeps the ranking of suggested products', async () => {
    prisma.$transaction.mockResolvedValue([
      null,
      [{ id: 'first' }, { id: 'second' }],
      [{ name: 'Сукні', slug: 'zhinky-sukni', parentName: 'Жінки' }],
    ]);
    prisma.product.findMany.mockResolvedValue(
      ['second', 'first'].map((id) => ({
        id,
        name: id,
        slug: id,
        price: 100,
        oldPrice: null,
        colors: [{ images: [{ url: `https://x/${id}.jpg` }] }],
      })),
    );

    const result = await service.suggest('сукня');

    expect(result.products.map((p) => p.slug)).toEqual(['first', 'second']);
    expect(result.products[0].imageUrl).toBe('https://x/first.jpg');
    expect(result.categories).toHaveLength(1);
  });
});