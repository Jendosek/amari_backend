import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { ProductColorInput } from './dto/create-product';
import { AdminProductEntity } from './product-admin-response';
import { ProductsService } from './products.service';

type Variant = {
  id: string;
  colorId: string;
  sku: string;
  size: string;
  stock: number;
  sortOrder: number;
};
type Color = { id: string; name: string; hex: string; sortOrder: number };

// Model the relevant FK cascade and uniqueness rules rather than merely checking
// query order: deleting a color deletes its variants, just as PostgreSQL does.
function setup() {
  const colors = new Map<string, Color>([
    ['black', { id: 'black', name: 'Black', hex: '#000000', sortOrder: 0 }],
    ['white', { id: 'white', name: 'White', hex: '#FFFFFF', sortOrder: 1 }],
  ]);
  const variants = new Map<string, Variant>([
    [
      'v1',
      {
        id: 'v1',
        colorId: 'black',
        sku: 'SKU-1',
        size: 'M',
        stock: 3,
        sortOrder: 0,
      },
    ],
    [
      'v2',
      {
        id: 'v2',
        colorId: 'white',
        sku: 'SKU-2',
        size: 'L',
        stock: 2,
        sortOrder: 0,
      },
    ],
  ]);
  const current = {
    id: 'product',
    price: 100,
    oldPrice: null,
    colors: [...colors.values()].map((color) => ({
      ...color,
      images: [],
      variants: [...variants.values()]
        .filter((v) => v.colorId === color.id)
        .map((v) => ({ ...v })),
    })),
  } as unknown as AdminProductEntity;

  function assertVariant(candidate: Variant) {
    if (!colors.has(candidate.colorId)) throw new Error('Missing color');
    for (const other of variants.values()) {
      if (other.id === candidate.id) continue;
      if (other.sku === candidate.sku) throw new Error('Duplicate SKU');
      if (other.colorId === candidate.colorId && other.size === candidate.size)
        throw new Error('Duplicate size');
    }
  }
  const createVariant = (data: Omit<Variant, 'id'>) => {
    const variant = { ...data, id: `new-${data.sku}` };
    assertVariant(variant);
    variants.set(variant.id, variant);
    return variant;
  };
  const tx = {
    product: { update: jest.fn() },
    productVariant: {
      deleteMany: jest.fn(({ where }) => {
        for (const [id, variant] of variants)
          if (!where.sku.notIn.includes(variant.sku)) variants.delete(id);
      }),
      update: jest.fn(({ where, data }) => {
        const old = variants.get(where.id);
        if (!old) throw new Error('Variant was deleted');
        const next = { ...old, ...data };
        assertVariant(next);
        variants.set(where.id, next);
        return next;
      }),
      create: jest.fn(({ data }) => createVariant(data)),
    },
    productColor: {
      deleteMany: jest.fn(({ where }) => {
        for (const id of where.id.in) {
          colors.delete(id);
          for (const [variantId, variant] of variants)
            if (variant.colorId === id) variants.delete(variantId);
        }
      }),
      update: jest.fn(({ where, data }) => {
        const next = { ...colors.get(where.id)!, ...data };
        colors.set(where.id, next);
        return next;
      }),
      create: jest.fn(({ data }) => {
        const color = {
          id: `new-${data.name}`,
          name: data.name,
          hex: data.hex,
          sortOrder: data.sortOrder,
        };
        colors.set(color.id, color);
        for (const variant of data.variants?.create ?? [])
          createVariant({ ...variant, colorId: color.id });
        return color;
      }),
    },
    productImage: { deleteMany: jest.fn(), createMany: jest.fn() },
  };
  const prisma = {
    $transaction: jest.fn(
      async (callback: (client: unknown) => Promise<void>) => callback(tx),
    ),
    productVariant: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const service = new ProductsService(
    prisma as unknown as PrismaService,
    { deleteImage: jest.fn() } as unknown as CloudinaryService,
    { getOrThrow: () => 'amari-dev' } as unknown as ConfigService,
  );
  jest.spyOn(service, 'findOneForAdmin').mockResolvedValue(current);
  return { service, variants, colors };
}

const color = (name: string, sku: string, size: string): ProductColorInput => ({
  name,
  hex: '#112233',
  images: [],
  variants: [{ sku, size, stock: 7 }],
});

describe('ProductsService color synchronization', () => {
  it('renames a color without deleting or recreating its SKU', async () => {
    const { service, variants, colors } = setup();
    await service.update('product', { colors: [color('Blue', 'SKU-1', 'S')] });
    expect([...colors.values()].map((c) => c.name)).toEqual(['Blue']);
    expect(variants.size).toBe(1);
    expect(variants.get('v1')).toMatchObject({
      sku: 'SKU-1',
      colorId: 'new-Blue',
      size: 'S',
      stock: 7,
    });
  });

  it('moves an SKU out of a removed color into an existing color', async () => {
    const { service, variants, colors } = setup();
    await service.update('product', { colors: [color('White', 'SKU-1', 'M')] });
    expect(colors.has('black')).toBe(false);
    expect(variants.get('v1')).toMatchObject({
      colorId: 'white',
      sku: 'SKU-1',
    });
    expect(variants.has('v2')).toBe(false);
  });

  it('moves an SKU into a new color while its old color remains', async () => {
    const { service, variants } = setup();
    await service.update('product', {
      colors: [color('Black', 'SKU-NEW', 'M'), color('Blue', 'SKU-1', 'M')],
    });
    expect(variants.get('v1')).toMatchObject({
      colorId: 'new-Blue',
      sku: 'SKU-1',
    });
    expect([...variants.values()].some((v) => v.sku === 'SKU-NEW')).toBe(true);
  });

  it('swaps sizes without violating the unique color/size constraint', async () => {
    const { service, variants } = setup();
    await service.update('product', {
      colors: [color('White', 'SKU-1', 'L'), color('Black', 'SKU-2', 'M')],
    });
    expect(variants.get('v1')).toMatchObject({ colorId: 'white', size: 'L' });
    expect(variants.get('v2')).toMatchObject({ colorId: 'black', size: 'M' });
  });
});
