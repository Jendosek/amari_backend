import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Length,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class ProductImageInput {
  @ApiProperty({ description: 'url returned by POST /admin/uploads' })
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url: string;

  @ApiProperty({
    description: 'publicId returned by POST /admin/uploads',
    example: 'amari-dev/products/abc',
  })
  @IsString()
  @Length(1, 255)
  publicId: string;
}

export class ProductVariantInput {
  @ApiProperty({ example: 'M', maxLength: 20 })
  @Transform(trim)
  @IsString()
  @Length(1, 20)
  size: string;

  @ApiProperty({
    description: 'Unique article number across the store',
    example: 'AM-DRESS-BLK-M',
    pattern: '^[A-Za-z0-9-_.]{1,64}$',
  })
  @Transform(trim)
  @Matches(/^[A-Za-z0-9-_.]{1,64}$/, {
    message: 'sku can contain only latin letters, digits, "-", "_" and "."',
  })
  sku: string;

  @ApiProperty({ description: 'Items in stock', example: 10, minimum: 0 })
  @IsInt()
  @Min(0)
  @Max(100000)
  stock: number;
}

export class ProductColorInput {
  @ApiProperty({ example: 'Чорний', maxLength: 50 })
  @Transform(trim)
  @IsString()
  @Length(1, 50)
  name: string;

  @ApiProperty({ example: '#1A1A1A', pattern: '^#[0-9A-Fa-f]{6}$' })
  @Matches(/^#[0-9A-Fa-f]{6}$/, { message: 'hex must look like #1A1A1A' })
  hex: string;

  @ApiProperty({
    type: () => [ProductImageInput],
    description: 'First image is the main one; order is kept',
  })
  @IsArray()
  @ArrayMaxSize(15)
  @ValidateNested({ each: true })
  @Type(() => ProductImageInput)
  images: ProductImageInput[];

  @ApiProperty({
    type: () => [ProductVariantInput],
    description: 'Sizes in display order (S before M)',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(30)
  @ValidateNested({ each: true })
  @Type(() => ProductVariantInput)
  variants: ProductVariantInput[];
}

export class CreateProductDto {
  @ApiProperty({ example: 'Сукня міді з льону', maxLength: 200 })
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  name: string;

  @ApiPropertyOptional({
    description: 'Generated from the name if omitted',
    example: 'suknia-midi-z-lonu',
  })
  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug can contain only lowercase latin letters, digits and "-"',
  })
  @Length(1, 220)
  slug?: string;

  @ApiProperty({ example: 'Легка сукня міді вільного крою' })
  @Transform(trim)
  @IsString()
  @Length(1, 5000)
  description: string;

  @ApiPropertyOptional({ example: '100% льон' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 1000)
  composition?: string;

  @ApiPropertyOptional({ example: 'Делікатне прання при 30°C' })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 1000)
  care?: string;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  categoryId: string;

  @ApiProperty({
    description: 'Current price in kopecks (129900 = 1299.00 UAH)',
    example: 129900,
  })
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  price: number;

  @ApiPropertyOptional({
    type: Number,
    nullable: true,
    description: 'Crossed-out price in kopecks, greater than price',
    example: 159900,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000_000)
  oldPrice?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isNew?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isBestseller?: boolean;

  @ApiPropertyOptional({
    default: true,
    description: 'false = archived, hidden from the store',
  })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({
    type: () => [ProductColorInput],
    description: 'Colors in display order',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => ProductColorInput)
  colors: ProductColorInput[];
}