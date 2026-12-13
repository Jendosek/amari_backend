import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export const RECENTLY_VIEWED_LIMIT = 30;

@Injectable()
export class RecentlyViewedService {
  constructor(private readonly prisma: PrismaService) {}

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