import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module';
import { RecentlyViewedModule } from '../recently-viewed/recently-viewed.module';
import { CatalogController } from './catalog.controller';
import { CatalogService } from './catalog.service';

@Module({
  imports: [CategoriesModule, RecentlyViewedModule],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}