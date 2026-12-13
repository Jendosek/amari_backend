import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CatalogProductCard } from '../catalog/catalog-response';
import { RecentlyViewedQueryDto } from './dto/recently-viewed-query';
import { RecentlyViewedService } from './recently-viewed.service';

@ApiTags('recently-viewed')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid access token' })
@Controller('recently-viewed')
export class RecentlyViewedController {
  constructor(private readonly recentlyViewed: RecentlyViewedService) {}

  @Get()
  @ApiOperation({ summary: 'My recently viewed products, latest first' })
  @ApiOkResponse({ type: [CatalogProductCard] })
  findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: RecentlyViewedQueryDto,
  ): Promise<CatalogProductCard[]> {
    return this.recentlyViewed.findAll(user.id, query.limit);
  }

  @Delete()
  @ApiOperation({ summary: 'Clear my history' })
  @ApiNoContentResponse()
  @HttpCode(HttpStatus.NO_CONTENT)
  clear(@CurrentUser() user: AuthUser): Promise<void> {
    return this.recentlyViewed.clear(user.id);
  }
}