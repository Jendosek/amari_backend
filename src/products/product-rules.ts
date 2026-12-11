import { BadRequestException } from '@nestjs/common';
import { ProductColorInput } from './dto/create-product';

export function assertValidPrices(price: number, oldPrice?: number | null) {
  if (oldPrice != null && oldPrice <= price) {
    throw new BadRequestException(
      'oldPrice must be greater than price (it is the crossed-out price)',
    );
  }
}

export function assertValidColors(
  colors: ProductColorInput[],
  imageFolder: string,
): string[] {
  const colorNames = new Set<string>();
  const skus = new Set<string>();

  for (const color of colors) {
    const name = color.name.toLowerCase();
    if (colorNames.has(name)) {
      throw new BadRequestException(`Color "${color.name}" is listed twice`);
    }
    colorNames.add(name);

    const sizes = new Set<string>();
    for (const variant of color.variants) {
      const size = variant.size.toLowerCase();
      if (sizes.has(size)) {
        throw new BadRequestException(
          `Size "${variant.size}" is listed twice for color "${color.name}"`,
        );
      }
      sizes.add(size);

      if (skus.has(variant.sku)) {
        throw new BadRequestException(`SKU "${variant.sku}" is listed twice`);
      }
      skus.add(variant.sku);
    }

    for (const image of color.images) {
      if (!image.publicId.startsWith(`${imageFolder}/`)) {
        throw new BadRequestException(
          `Image ${image.publicId} was not uploaded through /admin/uploads`,
        );
      }
    }
  }

  return [...skus];
}