import { Transform } from 'class-transformer';
import {
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Min,
} from 'class-validator';

export class CreateCategoryDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 100)
  name: string;

  /**
   * Parent category id; omit or null for a top-level category
   * @example null
   */
  @IsOptional()
  @IsUUID()
  parentId?: string | null;

  /**
   * Generated from the name if omitted (parent slug + name)
   * @example zhinky-sukni
   */
  @IsOptional()
  @Matches(/^[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'slug can contain only lowercase latin letters, digits and "-"',
  })
  @Length(1, 120)
  slug?: string;

  /** Position in the menu, lower comes first @example 0 */
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}