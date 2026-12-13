import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { RecentlyViewedModule } from '../recently-viewed/recently-viewed.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';
import { SearchModule } from '../search/search.module';

@Module({
  imports: [CategoriesModule, RecentlyViewedModule, SearchModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}