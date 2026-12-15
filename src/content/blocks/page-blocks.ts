import { IsIn } from 'class-validator';
import {
  ContentImage,
  ContentLink,
  Nested,
  NestedList,
  OptionalNested,
  OptionalText,
  Text,
  TEXT_MAX,
  THEMES,
  TITLE_MAX,
} from './content-common';

export class BannerCard {
  @Nested(() => ContentImage)
  image: ContentImage;

  @OptionalText(80)
  caption?: string;
}

export class BannerData {
  @OptionalText(60)
  eyebrow?: string;

  @Text(TITLE_MAX)
  title: string;

  @OptionalText(TEXT_MAX)
  text?: string;

  @OptionalText(200)
  note?: string;

  @OptionalText(40)
  buttonText?: string;

  @OptionalNested(() => ContentLink)
  link?: ContentLink;

  @Nested(() => ContentImage)
  image: ContentImage;

  @OptionalNested(() => ContentImage)
  imageMobile?: ContentImage;

  @IsIn(THEMES)
  theme: (typeof THEMES)[number];

  @IsIn(['left', 'center'])
  align: 'left' | 'center';

  @NestedList(() => BannerCard, 0, 3)
  cards: BannerCard[];
}

export const EDITORIAL_LAYOUTS = ['imageLeft', 'imageRight'] as const;

export class EditorialData {
  @Text(TITLE_MAX)
  title: string;

  @OptionalText(TITLE_MAX)
  subtitle?: string;

  @Text(TEXT_MAX)
  text: string;

  @Nested(() => ContentImage)
  image: ContentImage;

  @IsIn(EDITORIAL_LAYOUTS)
  layout: (typeof EDITORIAL_LAYOUTS)[number];

  @OptionalText(40)
  buttonText?: string;

  @OptionalNested(() => ContentLink)
  link?: ContentLink;
}

export class RichTextData {
  @Text(20000)
  markdown: string;
}