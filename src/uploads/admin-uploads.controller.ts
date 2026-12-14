import {
  BadRequestException,
  Controller,
  Delete,
  FileTypeValidator,
  HttpCode,
  HttpStatus,
  MaxFileSizeValidator,
  ParseFilePipe,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiOperation,
  ApiPayloadTooLargeResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Roles } from '../auth/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { CloudinaryService } from './cloudinary.service';
import { DeleteImageDto } from './dto/delete-image.dto';
import { UploadedImageDto } from './dto/uploaded-image.dto';
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_SIZE_BYTES } from './upload.constants';
import { UploadQueryDto } from './dto/upload-query';

@ApiTags('admin / uploads')
@ApiBearerAuth()
@ApiForbiddenResponse({ description: 'Admin role required' })
@Roles(Role.ADMIN)
@Controller('admin/uploads')
export class AdminUploadsController {
  constructor(
    private readonly cloudinary: CloudinaryService,
    private readonly config: ConfigService,
  ) {}

  @Post()
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMAGE_SIZE_BYTES } }),
  )
  @ApiOperation({
    summary: 'Upload a product or page photo to Cloudinary',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    },
  })
  @ApiCreatedResponse({ type: UploadedImageDto })
  @ApiBadRequestResponse({ description: 'No file or not a JPEG/PNG/WebP' })
  @ApiPayloadTooLargeResponse({ description: 'File is larger than 5 MB' })
  @ApiBadGatewayResponse({ description: 'Cloudinary is unavailable' })
  upload(
    @UploadedFile(
      new ParseFilePipe({
        validators: [
          new MaxFileSizeValidator({ maxSize: MAX_IMAGE_SIZE_BYTES }),
          new FileTypeValidator({ fileType: ALLOWED_IMAGE_TYPES }),
        ],
      }),
    )
    file: Express.Multer.File,
    @Query() { folder }: UploadQueryDto,
  ): Promise<UploadedImageDto> {
    return this.cloudinary.uploadImage(file.buffer, folder);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
        summary: 'Delete an uploaded photo that was not saved',
  })
  @ApiNoContentResponse({ description: 'Deleted (or already absent)' })
  @ApiBadRequestResponse({
    description: 'publicId is outside the project folder',
  })
  async remove(@Query() { publicId }: DeleteImageDto): Promise<void> {
    const folder = this.config.getOrThrow<string>('CLOUDINARY_FOLDER');
    if (!publicId.startsWith(`${folder}/`)) {
      throw new BadRequestException('Image does not belong to this project');
    }
    await this.cloudinary.deleteImage(publicId);
  }
}