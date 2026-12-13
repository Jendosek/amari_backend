import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import {
  CatalogFiltersResponse,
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
  ): Promise<CatalogProductListResponse> {
    return this.catalogService.findAll(query);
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
}