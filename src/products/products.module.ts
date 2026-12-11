import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module';
import { AdminProductsController } from './admin-products.controller';
import { ProductsService } from './products.service';

@Module({
    imports: [UploadsModule],
    controllers: [AdminProductsController],
    providers: [ProductsService],
    exports: [ProductsService],
})
export class ProductsModule { }