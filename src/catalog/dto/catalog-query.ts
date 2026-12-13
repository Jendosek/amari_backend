import { ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ToBoolean, ToList, Trim } from '../../common/query-transforms';

export enum CatalogSort {
  RELEVANCE = 'relevance',
  NEWEST = 'newest',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
  POPULAR = 'popular',
}

export class CatalogScopeQueryDto {
  @ApiPropertyOptional({
    description: 'Category slug; a top category includes its subcategories',
    example: 'zhinky-sukni',
  })
  @IsOptional()
  @Matches(/^[a-z0-9-]{1,100}$/, { message: 'category must be a slug' })
  category?: string;

  @ApiPropertyOptional({
    description: 'Words of the name; typos are allowed',
    example: 'сукня',
  })
  @IsOptional()
  @Trim()
  @IsString()
  @Length(2, 100)
  search?: string;
}

export class CatalogQueryDto extends IntersectionType(
  PaginationQueryDto,
  CatalogScopeQueryDto,
) {
  @ApiPropertyOptional({
    description: 'Sizes in stock, comma separated',
    example: 'S,M',
    type: String,
  })
  @IsOptional()
  @ToList()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 20, { each: true })
  sizes?: string[];

  @ApiPropertyOptional({
    description: 'Color names, comma separated, case-insensitive',
    example: 'Чорний,Білий',
    type: String,
  })
  @IsOptional()
  @ToList()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  colors?: string[];

  @ApiPropertyOptional({ description: 'In kopecks', example: 50000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMin?: number;

  @ApiPropertyOptional({ description: 'In kopecks', example: 200000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  priceMax?: number;

  @ApiPropertyOptional({ description: 'true = only discounted' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  sale?: boolean;

  @ApiPropertyOptional({ description: 'true = only marked New' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  new?: boolean;

  @ApiPropertyOptional({ description: 'true = only marked Bestseller' })
  @IsOptional()
  @ToBoolean()
  @IsBoolean()
  bestseller?: boolean;

  @ApiPropertyOptional({
    enum: CatalogSort,
    description: 'Default: relevance with search, newest without',
  })
  @IsOptional()
  @IsEnum(CatalogSort)
  sort?: CatalogSort;
}