import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class DeleteImageDto {
  /** @example amari-dev/products/abc */
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  publicId: string;
}