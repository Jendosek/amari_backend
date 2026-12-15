import { IsIn, IsInt, IsOptional, Max, Min, ValidateIf } from 'class-validator';
import {
  ContentImage,
  ContentLink,
  Nested,
  NestedList,
  OptionalNested,
  OptionalText,
  Slug,
  Text,
  TEXT_MAX,
  THEMES,
  TITLE_MAX,
} from './content-common';

export class HeroSlide {
  @OptionalText(60)
  eyebrow?: string;

  @Text(TITLE_MAX)
  title: string;

  @OptionalText(40)
  buttonText?: string;

  @OptionalNested(() => ContentLink)
  link?: ContentLink;

  @Nested(() => ContentImage)
  imageDesktop: ContentImage;

  @OptionalNested(() => ContentImage)
  imageMobile?: ContentImage;

  @IsIn(THEMES)
  theme: (typeof THEMES)[number];
}

export class HeroSliderData {
  @NestedList(() => HeroSlide, 1, 5)
  slides: HeroSlide[];
}

export class CategoryLinkItem {
  @Text(40)
  title: string;

  @OptionalText(80)
  subtitle?: string;

  @Nested(() => ContentLink)
  link: ContentLink;

  @OptionalNested(() => ContentImage)
  image?: ContentImage;
}

export class CategoryLinksData {
  @NestedList(() => CategoryLinkItem, 1, 6)
  items: CategoryLinkItem[];
}

export class Look {
  @Nested(() => ContentImage)
  image: ContentImage;

  @OptionalText(80)
  title?: string;

  @IsOptional()
  @Slug()
  productSlug?: string;
}

export class LookbookTab {
  @Text(30)
  label: string;

  @NestedList(() => Look, 1, 12)
  looks: Look[];
}

export class LookbookData {
  @Text(TITLE_MAX)
  title: string;

  @OptionalText(TEXT_MAX)
  text?: string;

  @OptionalText(40)
  buttonText?: string;

  @OptionalNested(() => ContentLink)
  link?: ContentLink;

  @NestedList(() => LookbookTab, 1, 4)
  tabs: LookbookTab[];
}

export class EditorialGalleryData {
  @Text(TITLE_MAX)
  title: string;

  @OptionalText(TEXT_MAX)
  text?: string;

  @NestedList(() => ContentImage, 2, 8)
  images: ContentImage[];

  @OptionalNested(() => ContentLink)
  link?: ContentLink;
}

export const PRODUCT_SOURCES = [
  'new',
  'popular',
  'bestseller',
  'sale',
  'category',
] as const;

export class ProductSource {
  @IsIn(PRODUCT_SOURCES)
  kind: (typeof PRODUCT_SOURCES)[number];

  @ValidateIf((source: ProductSource) => source.kind === 'category')
  @Slug()
  categorySlug?: string;
}

export class ProductRowData {
  @Text(TITLE_MAX)
  title: string;

  @Nested(() => ProductSource)
  source: ProductSource;

  @IsInt()
  @Min(4)
  @Max(24)
  limit: number;

  @OptionalText(40)
  buttonText?: string;

  @OptionalNested(() => ContentLink)
  link?: ContentLink;
}

export class CollectionBanner {
  @Text(TITLE_MAX)
  title: string;

  @OptionalText(TITLE_MAX)
  subtitle?: string;

  @OptionalText(40)
  buttonText?: string;

  @Nested(() => ContentLink)
  link: ContentLink;

  @Nested(() => ContentImage)
  image: ContentImage;

  @OptionalNested(() => ContentImage)
  imageMobile?: ContentImage;
}

export class CollectionBannersData {
  @NestedList(() => CollectionBanner, 1, 3)
  items: CollectionBanner[];
}

export class BrandInfoColumn {
  @Text(TITLE_MAX)
  title: string;

  @Text(TEXT_MAX)
  text: string;
}

export class BrandInfoData {
  @NestedList(() => BrandInfoColumn, 1, 3)
  columns: BrandInfoColumn[];

  @OptionalNested(() => ContentImage)
  image?: ContentImage;

  @OptionalText(TITLE_MAX)
  tagline?: string;
}