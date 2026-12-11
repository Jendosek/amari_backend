import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { CreateProductDto } from './dto/create-product';
import { AdminProductResponse, toAdminProduct } from './product-admin-response';
import { ProductsService } from './products.service';

@ApiTags('admin / products')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Admin role required' })
@Roles(Role.ADMIN)
@Controller('admin/products')
export class AdminProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @ApiOperation({
    summary: 'Create a product with its colors, photos and sizes',
  })
  @ApiCreatedResponse({ type: AdminProductResponse })
  @ApiBadRequestResponse({
    description: 'Validation failed, duplicate colors/sizes or bad prices',
  })
  @ApiNotFoundResponse({ description: 'Category not found' })
  @ApiConflictResponse({ description: 'Slug or SKU is already taken' })
  async create(@Body() dto: CreateProductDto): Promise<AdminProductResponse> {
    return toAdminProduct(await this.productsService.create(dto));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a product for editing (archived included)' })
  @ApiOkResponse({ type: AdminProductResponse })
  @ApiNotFoundResponse({ description: 'Product not found' })
  async findOne(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<AdminProductResponse> {
    return toAdminProduct(await this.productsService.findOneForAdmin(id));
  }
}