import { Injectable } from '@nestjs/common';
import { Category } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryTreeNode } from './category-tree-node';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  async findTree(): Promise<CategoryTreeNode[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return buildTree(categories);
  }
}

export function buildTree(categories: Category[]): CategoryTreeNode[] {
  const nodes = new Map<string, CategoryTreeNode>();
  for (const { id, name, slug, sortOrder } of categories) {
    nodes.set(id, { id, name, slug, sortOrder, children: [] });
  }

  const roots: CategoryTreeNode[] = [];
  for (const category of categories) {
    const node = nodes.get(category.id)!;
    const parent = category.parentId ? nodes.get(category.parentId) : null;
    (parent ? parent.children : roots).push(node);
  }
  return roots;
}