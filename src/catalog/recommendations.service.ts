import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CATALOG_CARD_SELECT,
  CatalogCardEntity,
  CatalogProductCard,
  toCatalogCard,
} from './catalog-response';
import { catalogOrderBy, IN_STOCK } from './catalog-filters';
import { CatalogSort } from './dto/catalog-query';
import { loadWishlistIds } from './wishlist-flags';

const HISTORY_DEPTH = 10;
const SIMILAR_CANDIDATES = 48;

export function byPriceCloseness<T extends { price: number }>(
  products: T[],
  price: number,
): T[] {
  return [...products].sort(
    (a, b) => Math.abs(a.price - price) - Math.abs(b.price - price),
  );
}

@Injectable()
export class RecommendationsService {
  constructor(private readonly prisma: PrismaService) {}

  async findSimilar(
    slug: string,
    limit: number,
    userId?: string,
  ): Promise<CatalogProductCard[]> {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: {
        id: true,
        price: true,
        categoryId: true,
        category: { select: { parentId: true } },
      },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const others: Prisma.ProductWhereInput = { id: { not: product.id } };
    const sameCategory = await this.popular(
      { ...others, categoryId: product.categoryId },
      SIMILAR_CANDIDATES,
    );
    const result = byPriceCloseness(sameCategory, product.price).slice(
      0,
      limit,
    );

    const parentId = product.category.parentId;
    if (result.length < limit && parentId) {
      const neighbours = await this.popular(
        {
          ...others,
          categoryId: { not: product.categoryId },
          category: { parentId },
        },
        limit - result.length,
      );
      result.push(...neighbours);
    }

    return this.toCards(result, userId);
  }

  async findRecommended(
    limit: number,
    userId?: string,
  ): Promise<CatalogProductCard[]> {
    const viewed = userId
      ? await this.prisma.recentlyViewed.findMany({
          where: { userId },
          orderBy: { viewedAt: 'desc' },
          take: HISTORY_DEPTH,
          select: {
            productId: true,
            product: { select: { categoryId: true } },
          },
        })
      : [];
    const exclude = viewed.map((v) => v.productId);
    const categoryIds = [...new Set(viewed.map((v) => v.product.categoryId))];

    const result =
      categoryIds.length > 0
        ? await this.popular(
            { id: { notIn: exclude }, categoryId: { in: categoryIds } },
            limit,
          )
        : [];

    if (result.length < limit) {
      const more = await this.popular(
        { id: { notIn: [...exclude, ...result.map((p) => p.id)] } },
        limit - result.length,
      );
      result.push(...more);
    }

    return this.toCards(result, userId);
  }

  private popular(where: Prisma.ProductWhereInput, take: number) {
    return this.prisma.product.findMany({
      where: { ...where, isActive: true, ...IN_STOCK },
      select: CATALOG_CARD_SELECT,
      orderBy: catalogOrderBy(CatalogSort.POPULAR),
      take,
    });
  }

  private async toCards(
    products: CatalogCardEntity[],
    userId?: string,
  ): Promise<CatalogProductCard[]> {
    const wishlist = await loadWishlistIds(
      this.prisma,
      userId,
      products.map((p) => p.id),
    );
    return products.map((p) => toCatalogCard(p, wishlist));
  }
}