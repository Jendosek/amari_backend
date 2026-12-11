import { ApiProperty } from '@nestjs/swagger';

export class CategoryTreeNode {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({ example: 'Сукні' })
  name: string;

  @ApiProperty({ example: 'zhinky-sukni' })
  slug: string;

  @ApiProperty({ example: 0 })
  sortOrder: number;

  @ApiProperty({ type: () => [CategoryTreeNode] })
  children: CategoryTreeNode[];
}