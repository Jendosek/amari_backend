import 'dotenv/config';
import 'reflect-metadata';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { flattenErrors } from '../src/content/content-validation';
import { ContentService } from '../src/content/content.service';
import { SaveContentPageDto } from '../src/content/dto/save-content-page';
import {
  cloudinaryName,
  knownImages,
  resolveImageFiles,
} from '../src/content/sync/content-files';
import { PrismaService } from '../src/prisma/prisma.service';
import { CloudinaryService } from '../src/uploads/cloudinary.service';

const CONTENT_DIR = join(__dirname, 'content');
const PAGES_DIR = join(CONTENT_DIR, 'pages');
const IMAGES_DIR = join(CONTENT_DIR, 'images');
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PENDING_URL = 'https://res.cloudinary.com/pending.jpg';

const config = new ConfigService();
const prisma = new PrismaService(config);
const cloudinary = new CloudinaryService(config);
const content = new ContentService(prisma, cloudinary);

interface LocalImage {
  buffer: Buffer;
  publicId: string;
  name: string;
}

async function main() {
  const args = process.argv.slice(2);
  const missingOnly = args.includes('--missing-only');
  const only = args.filter((arg) => !arg.startsWith('--'));

  const files = (await readdir(PAGES_DIR))
    .filter((file) => file.endsWith('.json'))
    .sort();
  const unknown = only.filter((slug) => !files.includes(`${slug}.json`));
  if (unknown.length > 0) {
    throw new Error(`No page files for: ${unknown.join(', ')}`);
  }
  const slugs = files
    .map((file) => file.replace(/\.json$/, ''))
    .filter((slug) => only.length === 0 || only.includes(slug));

  const existing = new Set(
    (await prisma.contentPage.findMany({ select: { slug: true } })).map(
      (page) => page.slug,
    ),
  );
  const known = knownImages(
    await prisma.contentBlock.findMany({ select: { data: true } }),
  );

  let failed = 0;
  for (const slug of slugs) {
    if (missingOnly && existing.has(slug)) {
      console.log(`${slug}: exists, skipped`);
      continue;
    }
    try {
      const uploaded = await syncPage(slug, known);
      const photos = uploaded > 0 ? `, ${uploaded} photo(s) uploaded` : '';
      console.log(`${slug}: saved${photos}`);
    } catch (error) {
      failed += 1;
      console.error(`\n${slug}.json: not saved`);
      for (const line of describe(error)) console.error(`  - ${line}`);
      console.error('');
    }
  }
  if (failed > 0) {
    process.exitCode = 1;
  }
}

async function syncPage(
  slug: string,
  known: Map<string, string>,
): Promise<number> {
  const raw: unknown = JSON.parse(
    await readFile(join(PAGES_DIR, `${slug}.json`), 'utf8'),
  );

  const local = new Map<string, LocalImage>();
  await resolveImageFiles(raw, async (file) => {
    if (!local.has(file)) local.set(file, await readImage(file));
    return { url: PENDING_URL, publicId: local.get(file)!.publicId };
  });

  const toPage = async (
    resolve: (image: LocalImage) => Promise<string> | string,
  ) => {
    const resolved = await resolveImageFiles(raw, async (file) => {
      const image = local.get(file)!;
      return { url: await resolve(image), publicId: image.publicId };
    });
    return toDto(resolved);
  };
  await content.validate(await toPage(() => PENDING_URL));

  let uploaded = 0;
  const uploads = new Map<string, Promise<string>>();
  const upload = async (image: LocalImage) => {
    const result = await cloudinary.uploadNamedImage(
      image.buffer,
      'content',
      image.name,
    );
    known.set(image.publicId, result.url);
    uploaded += 1;
    return result.url;
  };
  const dto = await toPage((image) => {
    const url = known.get(image.publicId);
    if (url) return url;
    if (!uploads.has(image.publicId)) {
      uploads.set(image.publicId, upload(image));
    }
    return uploads.get(image.publicId)!;
  });
  await content.save(slug, dto);
  return uploaded;
}

async function readImage(file: string): Promise<LocalImage> {
  const path = join(IMAGES_DIR, file);
  const size = (await stat(path).catch(() => null))?.size;
  if (size === undefined) {
    throw new Error(`image file not found: images/${file}`);
  }
  if (size > MAX_FILE_BYTES) {
    const megabytes = (size / 1024 / 1024).toFixed(1);
    throw new Error(
      `images/${file} is ${megabytes} MB, Cloudinary accepts up to 10 MB: save it as JPG`,
    );
  }
  const buffer = await readFile(path);
  const name = cloudinaryName(file, buffer);
  return { buffer, name, publicId: `${cloudinary.rootFolder}/content/${name}` };
}

function toDto(page: unknown): SaveContentPageDto {
  const dto = plainToInstance(SaveContentPageDto, page);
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