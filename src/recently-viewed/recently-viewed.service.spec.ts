import { PrismaService } from '../prisma/prisma.service';
import { RECENTLY_VIEWED_LIMIT } from './recently-viewed.constants';
import { RecentlyViewedService } from './recently-viewed.service';

describe('RecentlyViewedService', () => {
  let prisma: {
    recentlyViewed: {
      upsert: jest.Mock;
      findMany: jest.Mock;
      deleteMany: jest.Mock;
    };
    wishlistItem: { findMany: jest.Mock };
  };
  let service: RecentlyViewedService;

  beforeEach(() => {
    prisma = {
      recentlyViewed: {
        upsert: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn(),
      },
      wishlistItem: { findMany: jest.fn().mockResolvedValue([]) },
    };
    service = new RecentlyViewedService(prisma as unknown as PrismaService);
  });

  describe('record', () => {
    it('moves a repeated view to the top instead of duplicating it', async () => {
      await service.record('u1', 'p1');

      expect(prisma.recentlyViewed.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId_productId: { userId: 'u1', productId: 'p1' } },
          update: { viewedAt: expect.any(Date) as Date },
        }),
      );
      expect(prisma.recentlyViewed.deleteMany).not.toHaveBeenCalled();
    });

    it(`keeps only the latest ${RECENTLY_VIEWED_LIMIT} products`, async () => {
      prisma.recentlyViewed.findMany.mockResolvedValue([
        { productId: 'old1' },
        { productId: 'old2' },
      ]);

      await service.record('u1', 'p1');

      expect(prisma.recentlyViewed.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: RECENTLY_VIEWED_LIMIT }),
      );
      expect(prisma.recentlyViewed.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'u1', productId: { in: ['old1', 'old2'] } },
      });
    });
  });

  describe('findAll', () => {
    it('returns active products as cards with wishlist hearts', async () => {
      const product = (id: string) => ({
        id,
        name: id,
        slug: id,
        price: 100,
        oldPrice: null,
        isNew: false,
        isBestseller: false,
        colors: [],
      });
      prisma.recentlyViewed.findMany.mockResolvedValue([
        { product: product('p2') },
        { product: product('p1') },
      ]);
      prisma.wishlistItem.findMany.mockResolvedValue([{ productId: 'p1' }]);

      const cards = await service.findAll('u1', 12);

      expect(prisma.recentlyViewed.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'u1', product: { isActive: true } },
          orderBy: { viewedAt: 'desc' },
          take: 12,
        }),
      );
      expect(cards.map((c) => [c.id, c.inWishlist])).toEqual([
        ['p2', false],
        ['p1', true],
      ]);
    });
  });

  it('clear removes the whole history of the user', async () => {
    await service.clear('u1');

    expect(prisma.recentlyViewed.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'u1' },
    });
  });
});