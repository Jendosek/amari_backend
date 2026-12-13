import { PrismaService } from '../prisma/prisma.service';
import {
  RECENTLY_VIEWED_LIMIT,
  RecentlyViewedService,
} from './recently-viewed.service';

describe('RecentlyViewedService.record', () => {
  let prisma: {
    recentlyViewed: {
      upsert: jest.Mock;
      findMany: jest.Mock;
      deleteMany: jest.Mock;
    };
  };
  let service: RecentlyViewedService;

  beforeEach(() => {
    prisma = {
      recentlyViewed: {
        upsert: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        deleteMany: jest.fn(),
      },
    };
    service = new RecentlyViewedService(prisma as unknown as PrismaService);
  });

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