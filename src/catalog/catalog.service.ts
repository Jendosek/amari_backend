import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CategoriesService } from '../categories/categories.service';
import { toSkipTake } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { RecentlyViewedService } from '../recently-viewed/recently-viewed.service';
import {
  CATALOG_CARD_SELECT,
  CATALOG_DETAILS_SELECT,
  CatalogFiltersResponse,
  CatalogProductDetails,
  CatalogProductListResponse,
  toCatalogCard,
  toCatalogDetails,
} from './catalog-response';
import {
  buildCatalogWhere,
  buildScopeWhere,
  catalogOrderBy,
  compareSizes,
} from './catalog-filters';
import { CatalogQueryDto, CatalogScopeQueryDto } from './dto/catalog-query';

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
    private readonly recentlyViewed: RecentlyViewedService,
  ) {}

  async findAll(
    query: CatalogQueryDto,
    userId?: string,
  ): Promise<CatalogProductListResponse> {
    if (
      query.priceMin !== undefined &&
      query.priceMax !== undefined &&
      query.priceMin > query.priceMax
    ) {
      throw new BadRequestException(
        'priceMin must not be greater than priceMax',
      );
    }

    const where = buildCatalogWhere(query, await this.categoryIds(query));
    const [products, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        select: CATALOG_CARD_SELECT,
        orderBy: catalogOrderBy(query.sort),
        ...toSkipTake(query),
      }),
      this.prisma.product.count({ where }),
    ]);

    const wishlist = await this.wishlistIds(
      userId,
      products.map((p) => p.id),
    );
    return {
      items: products.map((p) => toCatalogCard(p, wishlist)),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async getFilters(
    query: CatalogScopeQueryDto,
  ): Promise<CatalogFiltersResponse> {
    const productWhere = buildScopeWhere(query, await this.categoryIds(query));

    const [variants, colors, prices] = await this.prisma.$transaction([
      this.prisma.productVariant.findMany({
        where: { stock: { gt: 0 }, color: { product: productWhere } },
        distinct: ['size'],
        select: { size: true },
      }),
      this.prisma.productColor.findMany({
        where: { product: productWhere },
        distinct: ['name'],
        orderBy: { name: 'asc' },
        select: { name: true, hex: true },
      }),
      this.prisma.product.aggregate({
        where: productWhere,
        _min: { price: true },
        _max: { price: true },
      }),
    ]);

    const uniqueColors = new Map<string, { name: string; hex: string }>();
    for (const color of colors) {
      const key = color.name.toLowerCase();
      if (!uniqueColors.has(key)) uniqueColors.set(key, color);
    }

    return {
      sizes: variants.map((v) => v.size).sort(compareSizes),
      colors: [...uniqueColors.values()],
      priceMin: prices._min.price,
      priceMax: prices._max.price,
    };
  }

  async findBySlug(
    slug: string,
    userId?: string,
  ): Promise<CatalogProductDetails> {
    const product = await this.prisma.product.findFirst({
      where: { slug, isActive: true },
      select: CATALOG_DETAILS_SELECT,
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    const [wishlist] = await Promise.all([
      this.wishlistIds(userId, [product.id]),
      this.recordView(product.id, userId),
    ]);
    return toCatalogDetails(product, wishlist.has(product.id));
  }

  private async recordView(productId: string, userId?: string): Promise<void> {
    try {
      await this.prisma.product.update({
        where: { id: productId },
        data: { viewCount: { increment: 1 }, popularity: { increment: 1 } },
      });
      if (userId) {
        await this.recentlyViewed.record(userId, productId);
      }
    } catch (error) {
      this.logger.warn(`Failed to record a view of ${productId}`, error);
    }
  }

  private async wishlistIds(
    userId: string | undefined,
    productIds: string[],
  ): Promise<Set<string>> {
    if (!userId || productIds.length === 0) {
      return new Set();
    }
    const items = await this.prisma.wishlistItem.findMany({
      where: { userId, productId: { in: productIds } },
      select: { productId: true },
    });
    return new Set(items.map((item) => item.productId));
  }

  private categoryIds(query: CatalogScopeQueryDto) {
    return query.category
      ? this.categoriesService.findSubtreeIds(query.category)
      : Promise.resolve(undefined);
  }
}