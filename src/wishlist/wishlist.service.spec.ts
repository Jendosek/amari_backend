import { ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WISHLIST_LIMIT, WISHLIST_POPULARITY } from './wishlist.constants';
import { WishlistService } from './wishlist.service';

describe('WishlistService', () => {
  let prisma: {
    $transaction: jest.Mock;
    product: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    wishlistItem: {
      findMany: jest.Mock;
      createManyAndReturn: jest.Mock;
      deleteMany: jest.Mock;
    };
  };
  let service: WishlistService;

  const items = (...ids: string[]) => ids.map((productId) => ({ productId }));

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
      product: {
        findFirst: jest.fn().mockResolvedValue({ id: 'p1' }),
        findMany: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      wishlistItem: {
        findMany: jest.fn().mockResolvedValue([]),
        createManyAndReturn: jest.fn(
          (args: { data: { productId: string }[] }) => args.data,
        ),
        deleteMany: jest.fn(),
      },
    };
    service = new WishlistService(prisma as unknown as PrismaService);
  });

  describe('add', () => {
    it('adds the product and raises its popularity', async () => {
      await service.add('u1', 'p1');

      expect(prisma.wishlistItem.createManyAndReturn).toHaveBeenCalledWith({
        data: [{ userId: 'u1', productId: 'p1' }],
        skipDuplicates: true,
        select: { productId: true },
      });
      expect(prisma.product.updateMany).toHaveBeenCalledWith({
        where: { id: { in: ['p1'] } },
        data: { popularity: { increment: WISHLIST_POPULARITY } },
      });
    });

    it('does nothing when the product is already there', async () => {
      prisma.wishlistItem.findMany.mockResolvedValue(items('p1'));

      await service.add('u1', 'p1');

      expect(prisma.wishlistItem.createManyAndReturn).not.toHaveBeenCalled();
    });

    it('returns 404 for a missing or archived product', async () => {
      prisma.product.findFirst.mockResolvedValue(null);

      await expect(service.add('u1', 'p1')).rejects.toThrow(NotFoundException);
    });

    it('returns 409 when the wishlist is full', async () => {
      const full = Array.from({ length: WISHLIST_LIMIT }, (_, i) => `x${i}`);
      prisma.wishlistItem.findMany.mockResolvedValue(items(...full));

      await expect(service.add('u1', 'p1')).rejects.toThrow(ConflictException);
    });
  });

  it('counts popularity only for rows really inserted', async () => {
    prisma.wishlistItem.createManyAndReturn.mockResolvedValueOnce([]);

    await service.add('u1', 'p1');

    expect(prisma.product.updateMany).not.toHaveBeenCalled();
  });

  describe('remove', () => {
    it('lowers popularity only when something was removed', async () => {
      prisma.wishlistItem.deleteMany.mockResolvedValueOnce({ count: 1 });
      await service.remove('u1', 'p1');
      expect(prisma.product.update).toHaveBeenCalledWith({
        where: { id: 'p1' },
        data: { popularity: { decrement: WISHLIST_POPULARITY } },
      });

      prisma.product.update.mockClear();
      prisma.wishlistItem.deleteMany.mockResolvedValueOnce({ count: 0 });
      await service.remove('u1', 'p1');
      expect(prisma.product.update).not.toHaveBeenCalled();
    });
  });

  describe('merge', () => {
    it('adds only new active products, without duplicates', async () => {
      prisma.wishlistItem.findMany
        .mockResolvedValueOnce(items('old'))
        .mockResolvedValueOnce([]);
      prisma.product.findMany.mockResolvedValue([{ id: 'old' }, { id: 'new' }]);

      await service.merge('u1', ['old', 'new', 'new', 'archived']);

      expect(prisma.wishlistItem.createManyAndReturn).toHaveBeenCalledWith({
        data: [{ userId: 'u1', productId: 'new' }],
        skipDuplicates: true,
        select: { productId: true },
      });
    });

    it('stops at the limit instead of failing', async () => {
      const almostFull = Array.from(
        { length: WISHLIST_LIMIT - 1 },
        (_, i) => `x${i}`,
      );
      prisma.wishlistItem.findMany
        .mockResolvedValueOnce(items(...almostFull))
        .mockResolvedValueOnce([]);
      prisma.product.findMany.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);

      await service.merge('u1', ['a', 'b']);

      expect(prisma.wishlistItem.createManyAndReturn).toHaveBeenCalledWith({
        data: [{ userId: 'u1', productId: 'a' }],
        skipDuplicates: true,
        select: { productId: true },
      });
    });
  });
});