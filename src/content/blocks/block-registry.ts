import { FooterData, HeaderNavData, ServiceLinksData } from './global-blocks';
import {
  BrandInfoData,
  CategoryLinksData,
  CollectionBannersData,
  EditorialGalleryData,
  HeroSliderData,
  LookbookData,
  ProductRowData,
} from './home-blocks';
import { BannerData, EditorialData, RichTextData } from './page-blocks';

export const BLOCK_TYPES = {
  headerNav: HeaderNavData,
  serviceLinks: ServiceLinksData,
  footer: FooterData,
  heroSlider: HeroSliderData,
  categoryLinks: CategoryLinksData,
  lookbook: LookbookData,
  editorialGallery: EditorialGalleryData,
  productRow: ProductRowData,
  collectionBanners: CollectionBannersData,
  brandInfo: BrandInfoData,
  banner: BannerData,
  editorial: EditorialData,
  richText: RichTextData,
} as const;

export type BlockType = keyof typeof BLOCK_TYPES;

export const BLOCK_TYPE_NAMES = Object.keys(BLOCK_TYPES) as BlockType[];