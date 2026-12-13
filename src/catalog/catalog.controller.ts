import { Controller, Get, Param, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { AuthUser } from '../auth/auth-user';
import { OptionalUser } from '../auth/decorators/optional-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import {
  CatalogFiltersResponse,
  CatalogProductDetails,
  CatalogProductListResponse,
} from './catalog-response';
import { CatalogService } from './catalog.service';
import { CatalogQueryDto, CatalogScopeQueryDto } from './dto/catalog-query';

@ApiTags('catalog')
@Public()
@Controller('products')
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  @ApiOperation({ summary: 'Catalog: filters, sorting and pagination' })
  @ApiOkResponse({ type: CatalogProductListResponse })
  @ApiNotFoundResponse({ description: 'Category not found' })
  findAll(
    @Query() query: CatalogQueryDto,
    @OptionalUser() user: AuthUser | null,
  ): Promise<CatalogProductListResponse> {
    return this.catalogService.findAll(query, user?.id);
  }

  @Get('filters')
  @ApiOperation({
    summary: 'Sizes, colors and price range for the filter panel',
  })
  @ApiOkResponse({ type: CatalogFiltersResponse })
  @ApiNotFoundResponse({ description: 'Category not found' })
  getFilters(
    @Query() query: CatalogScopeQueryDto,
  ): Promise<CatalogFiltersResponse> {
    return this.catalogService.getFilters(query);
  }

  @Get(':slug')
  @ApiOperation({
    summary: 'Product page; counts a view and saves it to recently viewed',
  })
  @ApiOkResponse({ type: CatalogProductDetails })
  @ApiNotFoundResponse({ description: 'Product not found or archived' })
  findOne(
    @Param('slug') slug: string,
    @OptionalUser() user: AuthUser | null,
  ): Promise<CatalogProductDetails> {
    return this.catalogService.findBySlug(slug, user?.id);
  }
}