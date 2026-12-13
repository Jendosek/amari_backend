import { PrismaService } from '../prisma/prisma.service';
import {
  byPriceCloseness,
  RecommendationsService,
} from './recommendations.service';

describe('byPriceCloseness', () => {
  it('puts the closest price first and keeps the order of ties', () => {
    const products = [
      { id: 'far', price: 300 },
      { id: 'tie1', price: 90 },
      { id: 'tie2', price: 110 },
      { id: 'exact', price: 100 },
    ];

    expect(byPriceCloseness(products, 100).map((p) => p.id)).toEqual([
      'exact',
      'tie1',
      'tie2',
      'far',
    ]);
  });
});

describe('RecommendationsService.findRecommended', () => {
  const card = (id: string) => ({
    id,
    name: id,
    slug: id,
    price: 100,
    oldPrice: null,
    isNew: false,
    isBestseller: false,
    colors: [],
  });
  let prisma: {
    recentlyViewed: { findMany: jest.Mock };
    product: { findMany: jest.Mock };
    wishlistItem: { findMany: jest.Mock };
  };
  let service: RecommendationsService;

  beforeEach(() => {
    prisma = {
      recentlyViewed: { findMany: jest.fn() },
      product: { findMany: jest.fn() },
      wishlistItem: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new RecommendationsService(prisma as unknown as PrismaService);
  });

  it('gives a guest the most popular products', async () => {
    prisma.product.findMany.mockResolvedValue([card('p1')]);

    const result = await service.findRecommended(4);

    expect(result.map((p) => p.id)).toEqual(['p1']);
    expect(prisma.recentlyViewed.findMany).not.toHaveBeenCalled();
    expect(prisma.product.findMany).toHaveBeenCalledTimes(1);
  });

  it('uses viewed categories and fills the rest with popular', async () => {
    prisma.recentlyViewed.findMany.mockResolvedValue([
      { productId: 'seen', product: { categoryId: 'dresses' } },
    ]);
    prisma.product.findMany
      .mockResolvedValueOnce([card('dress')])
      .mockResolvedValueOnce([card('popular')]);

    const result = await service.findRecommended(2, 'u1');

    expect(result.map((p) => p.id)).toEqual(['dress', 'popular']);
    const [first, second] = prisma.product.findMany.mock.calls.map(
      ([args]: [{ where: object }]) => args.where,
    );
    expect(first).toMatchObject({
      id: { notIn: ['seen'] },
      categoryId: { in: ['dresses'] },
    });
    expect(second).toMatchObject({ id: { notIn: ['seen', 'dress'] } });
  });
});