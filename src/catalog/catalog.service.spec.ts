import { BadRequestException, NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { CategoriesService } from '../categories/categories.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecentlyViewedService } from '../recently-viewed/recently-viewed.service';
import { SearchService } from '../search/search.service';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto } from './dto/catalog-query';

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

describe('CatalogService', () => {
  let prisma: {
    $transaction: jest.Mock;
    product: {
      findMany: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
    };
    wishlistItem: { findMany: jest.Mock };
  };
  let search: { findProductIds: jest.Mock };
  let recentlyViewed: { record: jest.Mock };
  let service: CatalogService;

  const query = (raw: Record<string, unknown>) =>
    plainToInstance(CatalogQueryDto, raw);

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((queries: Promise<unknown>[]) =>
        Promise.all(queries),
      ),
      product: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      wishlistItem: { findMany: jest.fn().mockResolvedValue([]) },
    };
    search = { findProductIds: jest.fn() };
    recentlyViewed = { record: jest.fn() };
    service = new CatalogService(
      prisma as unknown as PrismaService,
      {} as CategoriesService,
      recentlyViewed as unknown as RecentlyViewedService,
      search as unknown as SearchService,
    );
  });

  describe('findAll', () => {
    it('rejects a price range turned upside down', async () => {
      await expect(
        service.findAll(query({ priceMin: '500', priceMax: '100' })),
      ).rejects.toThrow(BadRequestException);
    });

    it('orders search results by the search ranking, page by page', async () => {
      search.findProductIds.mockResolvedValue(['best', 'good', 'ok']);
      // Ids that passed the other filters, in database order
      prisma.product.findMany
        .mockResolvedValueOnce([{ id: 'ok' }, { id: 'best' }, { id: 'good' }])
        .mockResolvedValueOnce([card('good'), card('ok')]);

      const result = await service.findAll(
        query({ search: 'сукня', limit: '2', page: '2' }),
      );

      expect(result.total).toBe(3);
      expect(result.items.map((item) => item.id)).toEqual(['ok']);
    });

    it('uses the normal order when a sort is picked with search', async () => {
      search.findProductIds.mockResolvedValue(['p1']);
      prisma.product.findMany.mockResolvedValue([card('p1')]);
      prisma.product.count.mockResolvedValue(1);

      await service.findAll(query({ search: 'сукня', sort: 'price_asc' }));

      expect(prisma.product.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ price: 'asc' }, { id: 'asc' }],
        }),
      );
    });
  });

  describe('findBySlug', () => {
    const details = {
      ...card('p1'),
      description: 'd',
      composition: null,
      care: null,
      category: { name: 'Сукні', slug: 'sukni', parent: null },
    };

    it('returns 404 for a missing or archived product', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      await expect(service.findBySlug('nope')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('counts the view and records the history of a logged-in user', async () => {
      prisma.product.findFirst.mockResolvedValue(details);

      await service.findBySlug('p1', 'u1');

      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { viewCount: { increment: 1 }, popularity: { increment: 1 } },
      });
      expect(recentlyViewed.record).toHaveBeenCalledWith('u1', 'p1');
    });

    it('still shows the product when counting the view fails', async () => {
      prisma.product.findFirst.mockResolvedValue(details);
      prisma.product.update.mockRejectedValue(new Error('db is down'));

      await expect(service.findBySlug('p1')).resolves.toMatchObject({
        id: 'p1',
      });
    });
  });
});