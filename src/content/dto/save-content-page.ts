import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { BLOCK_TYPE_NAMES } from '../blocks/block-registry';
import type { BlockType } from '../blocks/block-registry';
import { OptionalText, Text } from '../blocks/content-common';

export class ContentBlockInput {
  @ApiProperty({ enum: BLOCK_TYPE_NAMES, example: 'editorial' })
  @IsIn(BLOCK_TYPE_NAMES)
  type: BlockType;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isVisible?: boolean;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Fields of the block; checked by the rules of its type',
  })
  @IsObject()
  data: Record<string, unknown>;
}

export class SaveContentPageDto {
  @ApiProperty({ example: 'Про нас' })
  @Text(120)
  title: string;

  @ApiPropertyOptional({ example: 'AMARI — історія про індивідуальність' })
  @OptionalText(300)
  seoDescription?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isPublished?: boolean;

  @ApiProperty({ type: () => [ContentBlockInput] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ContentBlockInput)
  blocks: ContentBlockInput[];
}