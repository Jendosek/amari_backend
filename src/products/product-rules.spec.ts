import { ProductColorInput } from './dto/create-product';
import { assertValidColors, assertValidPrices } from './product-rules';

const color = (
  name: string,
  variants: [size: string, sku: string][],
  publicIds: string[] = ['amari-dev/products/a'],
): ProductColorInput => ({
  name,
  hex: '#000000',
  images: publicIds.map((publicId) => ({ url: 'https://x/a.jpg', publicId })),
  variants: variants.map(([size, sku]) => ({ size, sku, stock: 1 })),
});

describe('assertValidPrices', () => {
  it('accepts a product without a discount', () => {
    expect(() => assertValidPrices(129900, null)).not.toThrow();
  });

  it.each([129900, 100])(
    'rejects oldPrice %i not greater than price',
    (old) => {
      expect(() => assertValidPrices(129900, old)).toThrow('oldPrice');
    },
  );
});

describe('assertValidColors', () => {
  it('returns all SKUs of a valid product', () => {
    const skus = assertValidColors(
      [
        color('Чорний', [
          ['S', 'A-1'],
          ['M', 'A-2'],
        ]),
        color('Бежевий', [['S', 'A-3']]),
      ],
      'amari-dev',
    );

    expect(skus).toEqual(['A-1', 'A-2', 'A-3']);
  });

  it('allows the same size in different colors', () => {
    expect(() =>
      assertValidColors(
        [color('Чорний', [['M', 'A-1']]), color('Бежевий', [['M', 'A-2']])],
        'amari-dev',
      ),
    ).not.toThrow();
  });

  it.each([
    [
      'color names',
      [color('Чорний', [['S', 'A-1']]), color('чорний', [['S', 'A-2']])],
    ],
    [
      'sizes in one color',
      [
        color('Чорний', [
          ['S', 'A-1'],
          ['s', 'A-2'],
        ]),
      ],
    ],
    ['SKUs', [color('Чорний', [['S', 'A-1']]), color('Білий', [['S', 'A-1']])]],
  ])('rejects duplicate %s', (_case, colors) => {
    expect(() => assertValidColors(colors, 'amari-dev')).toThrow('twice');
  });

  it('rejects images from outside the project folder', () => {
    expect(() =>
      assertValidColors(
        [color('Чорний', [['S', 'A-1']], ['old-project/photo'])],
        'amari-dev',
      ),
    ).toThrow('/admin/uploads');
  });
});