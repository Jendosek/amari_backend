import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsUUID } from 'class-validator';
import { WISHLIST_LIMIT } from '../wishlist.constants';

export class MergeWishlistDto {
  @ApiProperty({
    type: [String],
    description: 'Products liked as a guest (kept by the frontend)',
    example: ['01a2669c-3b24-70cd-92ac-1f0b5e5c9a11'],
  })
  @IsArray()
  @ArrayMaxSize(WISHLIST_LIMIT)
  @IsUUID('all', { each: true })
  productIds: string[];
}