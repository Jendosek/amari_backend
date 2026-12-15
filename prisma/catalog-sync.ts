import 'dotenv/config';
import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { readFile, stat } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { flattenErrors } from '../src/content/content-validation';
import { cloudinaryName } from '../src/content/sync/content-files';
import { PrismaService } from '../src/prisma/prisma.service';
import { CreateProductDto } from '../src/products/dto/create-product';
import {
  assertValidColors,
  assertValidPrices,
} from '../src/products/product-rules';
import { ProductsService } from '../src/products/products.service';
import { CloudinaryService } from '../src/uploads/cloudinary.service';

const PRISMA_DIR = __dirname;
const PRODUCTS_FILE = join(PRISMA_DIR, 'catalog', 'products.json');
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PENDING_URL = 'https://res.cloudinary.com/pending.jpg';

interface DemoColor {
  name: string;
  hex: string;
  images: string[];
  variants: { size: string; sku: string; stock: number }[];
}

interface DemoProduct {
  slug: string;
  category: string;
  popularity?: number;
  colors: DemoColor[];
  [field: string]: unknown;
}

interface LocalImage {
  buffer: Buffer;
  name: string;
  publicId: string;
}

const config = new ConfigService();
const prisma = new PrismaService(config);
const cloudinary = new CloudinaryService(config);
const products = new ProductsService(prisma, cloudinary, config);

async function main() {
  const missingOnly = process.argv.includes('--missing-only');
  const demo = JSON.parse(
    await readFile(PRODUCTS_FILE, 'utf8'),
  ) as DemoProduct[];

  const existing = new Map(
    (await prisma.product.findMany({ select: { id: true, slug: true } })).map(
      (p) => [p.slug, p.id],
    ),
  );
  const categories = new Map(
    (await prisma.category.findMany({ select: { id: true, slug: true } })).map(
      (c) => [c.slug, c.id],
    ),
  );
  const known = new Map(
    (
      await prisma.productImage.findMany({
        select: { publicId: true, url: true },
      })
    ).map((image) => [image.publicId, image.url]),
  );

  let failed = 0;
  for (const product of demo) {
    if (missingOnly && existing.has(product.slug)) {
      console.log(`${product.slug}: exists, skipped`);
      continue;
    }
    try {
      const result = await syncProduct(
        product,
        existing.get(product.slug),
        categories,
        known,
      );
      console.log(`${product.slug}: ${result}`);
    } catch (error) {
      failed += 1;
      console.error(`\n${product.slug}: not saved`);
      for (const line of describe(error)) console.error(`  - ${line}`);
      console.error('');
    }
  }
  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function syncProduct(
  product: DemoProduct,
  existingId: string | undefined,
  categories: Map<string, string>,
  known: Map<string, string>,
): Promise<string> {
  const { category, popularity, colors, ...fields } = product;
  const categoryId = categories.get(category);
  if (!categoryId) {
    throw new Error(
      `category "${category}" does not exist: run npx prisma db seed`,
    );
  }

  const local = new Map<string, LocalImage>();
  const missing: string[] = [];
  for (const file of new Set(colors.flatMap((color) => color.images))) {
    const image = await readImage(file);
    if (image) local.set(file, image);
    else missing.push(file);
  }

  const toDto = (urlOf: (image: LocalImage) => string): CreateProductDto =>
    validated({
      ...fields,
      categoryId,
      colors: colors.map((color) => ({
        ...color,
        images: color.images
          .filter((file) => local.has(file))
          .map((file) => {
            const image = local.get(file)!;
            return { url: urlOf(image), publicId: image.publicId };
          }),
      })),
    });

  const draft = toDto(() => PENDING_URL);
  assertValidPrices(draft.price, draft.oldPrice);
  const skus = assertValidColors(draft.colors, cloudinary.rootFolder);
  const taken = await prisma.productVariant.findMany({
    where: {
      sku: { in: skus },
      ...(existingId && { color: { productId: { not: existingId } } }),
    },
    select: { sku: true },
  });
  if (taken.length > 0) {
    throw new Error(
      `SKU already used by another product: ${taken.map((v) => v.sku).join(', ')}`,
    );
  }

  let uploaded = 0;
  for (const image of local.values()) {
    if (known.has(image.publicId)) continue;
    const result = await cloudinary.uploadNamedImage(
      image.buffer,
      'products',
      image.name,
    );
    known.set(image.publicId, result.url);
    uploaded += 1;
  }
  const dto = toDto((image) => known.get(image.publicId)!);

  if (existingId) {
    await products.update(existingId, dto);
  } else {
    const created = await products.create(dto);
    if (popularity !== undefined) {
      await prisma.product.update({
        where: { id: created.id },
        data: { popularity },
      });
    }
  }

  const notes = [existingId ? 'updated' : 'created'];
  if (uploaded > 0) notes.push(`${uploaded} photo(s) uploaded`);
  if (missing.length > 0) notes.push(`no photo yet: ${missing.join(', ')}`);
  return notes.join(', ');
}

async function readImage(file: string): Promise<LocalImage | null> {
  const path = join(PRISMA_DIR, file);
  const size = (await stat(path).catch(() => null))?.size;
  if (size === undefined) return null;
  if (size > MAX_FILE_BYTES) {
    const megabytes = (size / 1024 / 1024).toFixed(1);
    throw new Error(
      `${file} is ${megabytes} MB, Cloudinary accepts up to 10 MB: save it as JPG`,
    );
  }
  const buffer = await readFile(path);
  const name = cloudinaryName(`demo/${basename(file)}`, buffer);
  return {
    buffer,
    name,
    publicId: `${cloudinary.rootFolder}/products/${name}`,
  };
}

function validated(body: unknown): CreateProductDto {
  const dto = plainToInstance(CreateProductDto, body);
  const errors = validateSync(dto, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length > 0) {
    throw new BadRequestException({ message: flattenErrors(errors, '') });
  }
  return dto;
}

function describe(error: unknown): string[] {
  if (error instanceof BadRequestException) {
    const { message } = error.getResponse() as { message: string | string[] };
    return Array.isArray(message) ? message : [message];
  }
  return [error instanceof Error ? error.message : String(error)];
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());