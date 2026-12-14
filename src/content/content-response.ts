import { ApiProperty } from '@nestjs/swagger';
import { BLOCK_TYPE_NAMES } from './blocks/block-registry';

const DATA_SCHEMA = {
  type: 'object',
  additionalProperties: true,
  description: 'Fields of the block: see docs/content-api.md for every type',
} as const;

export class ContentBlockResponse {
  @ApiProperty() id: string;
  @ApiProperty({ enum: BLOCK_TYPE_NAMES, example: 'heroSlider' })
  type: string;
  @ApiProperty(DATA_SCHEMA) data: Record<string, unknown>;
}

export class ContentPageResponse {
  @ApiProperty({ example: 'home' }) slug: string;
  @ApiProperty({ example: 'Головна' }) title: string;
  @ApiProperty({ type: String, nullable: true })
  seoDescription: string | null;
  @ApiProperty({
    type: () => [ContentBlockResponse],
    description: 'Visible blocks only, in the order of the page',
  })
  blocks: ContentBlockResponse[];
}

export class AdminContentBlock {
  @ApiProperty() id: string;
  @ApiProperty({ enum: BLOCK_TYPE_NAMES }) type: string;
  @ApiProperty() isVisible: boolean;
  @ApiProperty(DATA_SCHEMA) data: Record<string, unknown>;
}

export class AdminContentPage {
  @ApiProperty({ example: 'home' }) slug: string;
  @ApiProperty({ example: 'Головна' }) title: string;
  @ApiProperty({ type: String, nullable: true })
  seoDescription: string | null;
  @ApiProperty() isPublished: boolean;
  @ApiProperty() updatedAt: Date;
  @ApiProperty({ type: () => [AdminContentBlock] })
  blocks: AdminContentBlock[];
}

export class AdminContentPageListItem {
  @ApiProperty({ example: 'home' }) slug: string;
  @ApiProperty({ example: 'Головна' }) title: string;
  @ApiProperty() isPublished: boolean;
  @ApiProperty({ example: 7 }) blockCount: number;
  @ApiProperty() updatedAt: Date;
}