import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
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
import { AdminProductsQueryDto } from './dto/admin-products-query.dto';
import { CreateProductDto } from './dto/create-product';
import { UpdateProductDto } from './dto/update-product';
import {
  AdminProductListResponse,
  AdminProductResponse,
  toAdminListItem,
  toAdminProduct,
} from './product-admin-response';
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

  @Get()
  @ApiOperation({
    summary:
      'List products for the admin (archived included), newest edits first',
  })
  @ApiOkResponse({ type: AdminProductListResponse })
  async findAll(
    @Query() query: AdminProductsQueryDto,
  ): Promise<AdminProductListResponse> {
    const page = await this.productsService.findAllForAdmin(query);
    return { ...page, items: page.items.map(toAdminListItem) };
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

  @Patch(':id')
  @ApiOperation({
    summary: 'Edit a product; send isActive: false to archive it',
    description:
      'If "colors" is sent, it replaces the whole list. Sizes are matched by SKU and keep their ids.',
  })
  @ApiOkResponse({ type: AdminProductResponse })
  @ApiBadRequestResponse({ description: 'Validation failed or bad prices' })
  @ApiNotFoundResponse({ description: 'Product or category not found' })
  @ApiConflictResponse({ description: 'Slug or SKU is already taken' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<AdminProductResponse> {
    return toAdminProduct(await this.productsService.update(id, dto));
  }
}