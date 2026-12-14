import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  v2 as cloudinary,
  UploadApiOptions,
  UploadApiResponse,
} from 'cloudinary';
import { UploadFolder } from './upload.constants';

export interface UploadedImage {
  url: string;
  publicId: string;
  width: number;
  height: number;
}

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly folder: string;

  constructor(config: ConfigService) {
    cloudinary.config({
      cloud_name: config.getOrThrow<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: config.getOrThrow<string>('CLOUDINARY_API_KEY'),
      api_secret: config.getOrThrow<string>('CLOUDINARY_API_SECRET'),
      secure: true,
    });
    this.folder = config.getOrThrow<string>('CLOUDINARY_FOLDER');
  }

  get rootFolder(): string {
    return this.folder;
  }

  async uploadImage(
    file: Buffer,
    subfolder: UploadFolder = 'products',
  ): Promise<UploadedImage> {
    try {
      const result = await this.uploadBuffer(file, subfolder);
      return {
        url: result.secure_url,
        publicId: result.public_id,
        width: result.width,
        height: result.height,
      };
    } catch (error) {
      this.logger.error('Cloudinary upload failed', error);
      throw new BadGatewayException('Image upload failed, try again later');
    }
  }

  async uploadNamedImage(
    file: Buffer,
    subfolder: UploadFolder,
    name: string,
  ): Promise<UploadedImage> {
    const result = await this.uploadBuffer(file, subfolder, {
      public_id: name,
      overwrite: false,
    });
    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
    };
  }

  async deleteImage(publicId: string): Promise<void> {
    try {
      await cloudinary.uploader.destroy(publicId, { invalidate: true });
    } catch (error) {
      this.logger.error(`Cloudinary delete failed for ${publicId}`, error);
    }
  }

  private uploadBuffer(
    file: Buffer,
    subfolder: UploadFolder,
    extra: UploadApiOptions = {},
  ): Promise<UploadApiResponse> {
    return new Promise((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: `${this.folder}/${subfolder}`,
            resource_type: 'image',
            ...extra,
          },
          (error, result) => {
            if (error || !result) {
              reject(error ?? new Error('Empty Cloudinary response'));
            } else {
              resolve(result);
            }
          },
        )
        .end(file);
    });
  }
}