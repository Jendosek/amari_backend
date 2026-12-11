export class UploadedImageDto {
  /** @example https://res.cloudinary.com/demo/image/upload/v1/amari-dev/products/abc.jpg */
  url: string;

  publicId: string;

  /** @example 1200 */
  width: number;

  /** @example 1800 */
  height: number;
}