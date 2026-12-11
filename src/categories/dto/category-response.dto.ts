import { Category } from '../../generated/prisma/client';

export class CategoryResponseDto {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  sortOrder: number;

  static fromEntity(category: Category): CategoryResponseDto {
    return {
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      sortOrder: category.sortOrder,
    };
  }
}