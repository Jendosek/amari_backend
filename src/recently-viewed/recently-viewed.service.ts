import { Injectable } from '@nestjs/common';
import {
  CATALOG_CARD_SELECT,
  CatalogProductCard,
  toCatalogCard,
} from '../catalog/catalog-response';
import { loadWishlistIds } from '../catalog/wishlist-flags';
import { PrismaService } from '../prisma/prisma.service';
import { RECENTLY_VIEWED_LIMIT } from './recently-viewed.constants';

@Injectable()
export class RecentlyViewedService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(userId: string, limit: number): Promise<CatalogProductCard[]> {
    const rows = await this.prisma.recentlyViewed.findMany({
      where: { userId, product: { isActive: true } },
      orderBy: { viewedAt: 'desc' },
      take: limit,
      select: { product: { select: CATALOG_CARD_SELECT } },
    });
    const products = rows.map((row) => row.product);
    const wishlist = await loadWishlistIds(
      this.prisma,
      userId,
      products.map((p) => p.id),
    );
    return products.map((p) => toCatalogCard(p, wishlist));
  }

  async clear(userId: string): Promise<void> {
    await this.prisma.recentlyViewed.deleteMany({ where: { userId } });
  }

  async record(userId: string, productId: string): Promise<void> {
    const viewedAt = new Date();
    await this.prisma.recentlyViewed.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, viewedAt },
      update: { viewedAt },
    });

    const stale = await this.prisma.recentlyViewed.findMany({
      where: { userId },
      orderBy: { viewedAt: 'desc' },
      skip: RECENTLY_VIEWED_LIMIT,
      select: { productId: true },
    });
    if (stale.length > 0) {
      await this.prisma.recentlyViewed.deleteMany({
        where: { userId, productId: { in: stale.map((s) => s.productId) } },
      });
    }
  }
}