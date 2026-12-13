import { ApiProperty } from '@nestjs/swagger';

export class SuggestedProduct {
  @ApiProperty({ example: 'Сукня міді з льону' }) name: string;
  @ApiProperty({ example: 'suknia-midi-z-lonu' }) slug: string;
  @ApiProperty({ example: 129900, description: 'In kopecks' }) price: number;
  @ApiProperty({ type: Number, nullable: true, example: 159900 })
  oldPrice: number | null;
  @ApiProperty({ type: String, nullable: true }) imageUrl: string | null;
}

export class SuggestedCategory {
  @ApiProperty({ example: 'Взуття' }) name: string;
  @ApiProperty({ example: 'zhinky-vzuttia' }) slug: string;
  @ApiProperty({
    type: String,
    nullable: true,
    example: 'Жінки',
    description: 'Tells apart categories with the same name',
  })
  parentName: string | null;
}

export class SearchSuggestResponse {
  @ApiProperty({ type: () => [SuggestedProduct] })
  products: SuggestedProduct[];
  @ApiProperty({ type: () => [SuggestedCategory] })
  categories: SuggestedCategory[];
}