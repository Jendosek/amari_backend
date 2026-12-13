import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { RecentlyViewedModule } from '../recently-viewed/recently-viewed.module';
import { SearchModule } from '../search/search.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { RecommendationsService } from './recommendations.service';

@Module({
  imports: [CategoriesModule, RecentlyViewedModule, SearchModule],
  controllers: [CatalogController],
  providers: [CatalogService, RecommendationsService],
})
export class CatalogModule {}