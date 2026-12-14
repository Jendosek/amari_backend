import { IsEmail } from 'class-validator';
import {
  ContentLink,
  Nested,
  NestedList,
  OptionalText,
  Text,
  TITLE_MAX,
} from './content-common';

export class TextLink {
  @Text(60)
  text: string;

  @Nested(() => ContentLink)
  link: ContentLink;
}

export class HeaderNavData {
  @NestedList(() => TextLink, 1, 8)
  items: TextLink[];
}

export class ServiceLink {
  @Text(60)
  title: string;

  @Text(TITLE_MAX)
  text: string;

  @Nested(() => ContentLink)
  link: ContentLink;
}

export class ServiceLinksData {
  @NestedList(() => ServiceLink, 1, 4)
  items: ServiceLink[];
}

export class FooterColumn {
  @Text(40)
  title: string;

  @NestedList(() => TextLink, 1, 10)
  links: TextLink[];
}

export class FooterData {
  @OptionalText(60)
  label?: string;

  @OptionalText(200)
  tagline?: string;

  @IsEmail()
  email: string;

  @NestedList(() => FooterColumn, 1, 6)
  columns: FooterColumn[];

  @Text(TITLE_MAX)
  copyright: string;

  @NestedList(() => TextLink, 0, 4)
  legalLinks: TextLink[];
}