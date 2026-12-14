import { BadRequestException, PipeTransform } from '@nestjs/common';

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export class ParseSlugPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!SLUG_PATTERN.test(value) || value.length > 100) {
      throw new BadRequestException(
        'slug must be lowercase latin words joined by "-"',
      );
    }
    return value;
  }
}