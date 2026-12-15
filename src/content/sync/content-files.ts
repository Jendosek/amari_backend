import { createHash } from 'node:crypto';

export interface ImageFileRef {
  file: string;
  alt: string;
}

const isObject = (node: unknown): node is Record<string, unknown> =>
  typeof node === 'object' && node !== null && !Array.isArray(node);

export const isImageFileRef = (node: unknown): node is ImageFileRef =>
  isObject(node) &&
  typeof node.file === 'string' &&
  Object.keys(node).every((key) => key === 'file' || key === 'alt');

export function cloudinaryName(file: string, content: Buffer): string {
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 8);
  const withoutExtension = file.replace(/\.[^./]+$/, '');
  return `${withoutExtension}-${hash}`;
}

export async function resolveImageFiles(
  node: unknown,
  resolve: (file: string) => Promise<{ url: string; publicId: string }>,
): Promise<unknown> {
  if (Array.isArray(node)) {
    return Promise.all(node.map((item) => resolveImageFiles(item, resolve)));
  }
  if (isImageFileRef(node)) {
    const image = await resolve(node.file);
    return { ...image, alt: node.alt };
  }
  if (isObject(node)) {
    const entries = await Promise.all(
      Object.entries(node).map(
        async ([key, value]) =>
          [key, await resolveImageFiles(value, resolve)] as const,
      ),
    );
    return Object.fromEntries(entries);
  }
  return node;
}

export function knownImages(blocks: { data: unknown }[]): Map<string, string> {
  const known = new Map<string, string>();
  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach(walk);
    } else if (isObject(node)) {
      if (typeof node.publicId === 'string' && typeof node.url === 'string') {
        known.set(node.publicId, node.url);
      }
      Object.values(node).forEach(walk);
    }
  };
  blocks.forEach((block) => walk(block.data));
  return known;
}