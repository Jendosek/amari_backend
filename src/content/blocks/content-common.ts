import { applyDecorators } from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsObject,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  MaxLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import { CatalogSort } from '../../catalog/dto/catalog-query';

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const Text = (maxLength: number) =>
  applyDecorators(
    IsNotEmpty(),
    IsString(),
    Matches(/\S/, { message: '$property must not be blank' }),
    MaxLength(maxLength),
  );

export const OptionalText = (maxLength: number) =>
  applyDecorators(IsOptional(), Text(maxLength));

export const Slug = () =>
  Matches(SLUG_PATTERN, { message: '$property must be a slug' });

export const Nested = <T>(type: () => new () => T) =>
  applyDecorators(IsDefined(), IsObject(), ValidateNested(), Type(type));

export const OptionalNested = <T>(type: () => new () => T) =>
  applyDecorators(IsOptional(), Nested(type));

export const NestedList = <T>(
  type: () => new () => T,
  min: number,
  max: number,
) =>
  applyDecorators(
    IsArray(),
    ArrayMinSize(min),
    ArrayMaxSize(max),
    IsObject({ each: true }),
    ValidateNested({ each: true }),
    Type(type),
  );

export const TITLE_MAX = 120;
export const TEXT_MAX = 3000;

export const THEMES = ['light', 'dark'] as const;

export class ContentImage {
  @IsUrl({ protocols: ['https'], require_protocol: true })
  url: string;

  @Text(300)
  publicId: string;

  @Text(200)
  alt: string;
}

const SLUG_LINKS = ['category', 'product', 'page'];
export const LINK_TYPES = [...SLUG_LINKS, 'catalog', 'external'] as const;
export type LinkType = (typeof LINK_TYPES)[number];

export class CatalogLinkQuery {
  @IsOptional()
  @Slug()
  category?: string;

  @IsOptional()
  @IsBoolean()
  sale?: boolean;

  @IsOptional()
  @IsBoolean()
  new?: boolean;

  @IsOptional()
  @IsBoolean()
  bestseller?: boolean;

  @IsOptional()
  @IsIn(Object.values(CatalogSort))
  sort?: CatalogSort;
}

export class ContentLink {
  @IsIn(LINK_TYPES)
  type: LinkType;

  @ValidateIf((link: ContentLink) => SLUG_LINKS.includes(link.type))
  @Slug()
  slug?: string;

  @ValidateIf((link: ContentLink) => link.type === 'catalog')
  @OptionalNested(() => CatalogLinkQuery)
  query?: CatalogLinkQuery;

  @ValidateIf((link: ContentLink) => link.type === 'external')
  @Matches(/^(https:\/\/|mailto:)\S+$/, {
    message: 'url must start with https:// or mailto:',
  })
  url?: string;
}
