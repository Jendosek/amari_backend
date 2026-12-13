import { ApiProperty } from '@nestjs/swagger';
import { CatalogProductCard } from '../catalog/catalog-response';

export class WishlistResponse {
  @ApiProperty({
    type: () => [CatalogProductCard],
    description: 'Last added first; archived products are hidden',
  })
  items: CatalogProductCard[];
  @ApiProperty({ example: 3 }) total: number;
}