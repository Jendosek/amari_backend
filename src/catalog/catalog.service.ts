import { BadRequestException, Injectable } from '@nestjs/common';
import { CategoriesService } from '../categories/categories.service';
import { toSkipTake } from '../common/dto/pagination-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CATALOG_CARD_SELECT,
  CatalogFiltersResponse,
  CatalogProductListResponse,
  toCatalogCard,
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
  constructor(
    private readonly prisma: PrismaService,
    private readonly categoriesService: CategoriesService,
  ) {}

  async findAll(query: CatalogQueryDto): Promise<CatalogProductListResponse> {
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

    return {
      items: products.map(toCatalogCard),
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

  private categoryIds(query: CatalogScopeQueryDto) {
    return query.category
      ? this.categoriesService.findSubtreeIds(query.category)
      : Promise.resolve(undefined);
  }
}