import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '../auth/decorators/public.decorator';
import { CategoriesService } from './categories.service';
import { CategoryTreeNode } from './category-tree-node';

@ApiTags('categories')
@Public()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Category tree for the catalog menu' })
  @ApiOkResponse({ type: [CategoryTreeNode] })
  findTree(): Promise<CategoryTreeNode[]> {
    return this.categoriesService.findTree();
  }
}