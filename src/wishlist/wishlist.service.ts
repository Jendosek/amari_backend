import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CATALOG_CARD_SELECT,
  toCatalogCard,
} from '../catalog/catalog-response';
import { PrismaService } from '../prisma/prisma.service';
import { WISHLIST_LIMIT, WISHLIST_POPULARITY } from './wishlist.constants';
import { WishlistResponse } from './wishlist-response';

@Injectable()
export class WishlistService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string): Promise<WishlistResponse> {
    const items = await this.prisma.wishlistItem.findMany({
      where: { userId, product: { isActive: true } },
      orderBy: { createdAt: 'desc' },
      select: { product: { select: CATALOG_CARD_SELECT } },
    });
    const all = new Set(items.map((item) => item.product.id));
    return {
      items: items.map((item) => toCatalogCard(item.product, all)),
      total: items.length,
    };
  }

  async add(userId: string, productId: string): Promise<void> {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, isActive: true },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const existing = await this.prisma.wishlistItem.findMany({
      where: { userId },
      select: { productId: true },
    });
    if (existing.some((item) => item.productId === productId)) {
      return;
    }
    if (existing.length >= WISHLIST_LIMIT) {
      throw new ConflictException(
        `Wishlist is full: at most ${WISHLIST_LIMIT} products`,
      );
    }

    await this.insert(userId, [productId]);
  }

  async remove(userId: string, productId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.wishlistItem.deleteMany({
        where: { userId, productId },
      });
      if (count > 0) {
        await tx.product.update({
          where: { id: productId },
          data: { popularity: { decrement: WISHLIST_POPULARITY } },
        });
      }
    });
  }

  async merge(userId: string, productIds: string[]): Promise<WishlistResponse> {
    const [existing, active] = await Promise.all([
      this.prisma.wishlistItem.findMany({
        where: { userId },
        select: { productId: true },
      }),
      this.prisma.product.findMany({
        where: { id: { in: productIds }, isActive: true },
        select: { id: true },
      }),
    ]);

    const already = new Set(existing.map((item) => item.productId));
    const activeIds = new Set(active.map((p) => p.id));
    const room = Math.max(0, WISHLIST_LIMIT - existing.length);
    const toAdd = [...new Set(productIds)]
      .filter((id) => activeIds.has(id) && !already.has(id))
      .slice(0, room);

    if (toAdd.length > 0) {
      await this.insert(userId, toAdd);
    }
    return this.findAll(userId);
  }

  private async insert(userId: string, productIds: string[]): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const created = await tx.wishlistItem.createManyAndReturn({
        data: productIds.map((productId) => ({ userId, productId })),
        skipDuplicates: true,
        select: { productId: true },
      });
      if (created.length === 0) return;

      await tx.product.updateMany({
        where: { id: { in: created.map((item) => item.productId) } },
        data: { popularity: { increment: WISHLIST_POPULARITY } },
      });
    });
  }
}