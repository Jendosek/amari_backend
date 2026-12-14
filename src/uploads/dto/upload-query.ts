import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { UPLOAD_FOLDERS } from '../upload.constants';
import type { UploadFolder } from '../upload.constants';

export class UploadQueryDto {
  @ApiPropertyOptional({
    enum: UPLOAD_FOLDERS,
    default: 'products',
    description: 'products: product photos; content: photos of pages',
  })
  @IsOptional()
  @IsIn(UPLOAD_FOLDERS)
  folder: UploadFolder = 'products';
}