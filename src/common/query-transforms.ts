import { Transform } from 'class-transformer';

export const ToBoolean = () =>
  Transform(({ value }: { value: unknown }) =>
    value === 'true' ? true : value === 'false' ? false : value,
  );

export const ToList = () =>
  Transform(({ value }: { value: unknown }) => {
    const parts = Array.isArray(value) ? value : [value];
    if (!parts.every((part) => typeof part === 'string')) {
      return value;
    }
    const items = parts
      .flatMap((part) => part.split(','))
      .map((item) => item.trim())
      .filter(Boolean);
    return [...new Set(items)];
  });

export const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );