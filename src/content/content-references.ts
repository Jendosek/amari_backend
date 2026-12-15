import { LINK_TYPES } from './blocks/content-common';

export type ReferenceKind = 'image' | 'category' | 'product';

export interface ContentReference {
  kind: ReferenceKind;
  path: string;
  value: string;
}

const isObject = (node: unknown): node is Record<string, unknown> =>
  typeof node === 'object' && node !== null && !Array.isArray(node);

function referencesOf(
  node: Record<string, unknown>,
  path: string,
): ContentReference[] {
  const found: ContentReference[] = [];
  if (typeof node.url === 'string' && typeof node.publicId === 'string') {
    found.push({
      kind: 'image',
      path: `${path}.publicId`,
      value: node.publicId,
    });
  }
  if (typeof node.productSlug === 'string') {
    found.push({
      kind: 'product',
      path: `${path}.productSlug`,
      value: node.productSlug,
    });
  }
  if ((LINK_TYPES as readonly unknown[]).includes(node.type)) {
    if (
      (node.type === 'category' || node.type === 'product') &&
      typeof node.slug === 'string'
    ) {
      found.push({ kind: node.type, path: `${path}.slug`, value: node.slug });
    }
    const query = node.query;
    if (
      node.type === 'catalog' &&
      isObject(query) &&
      typeof query.category === 'string'
    ) {
      found.push({
        kind: 'category',
        path: `${path}.query.category`,
        value: query.category,
      });
    }
  }
  return found;
}

export function collectReferences(
  blocks: { data: unknown }[],
): ContentReference[] {
  const found: ContentReference[] = [];
  const walk = (node: unknown, path: string) => {
    if (Array.isArray(node)) {
      node.forEach((item, index) => walk(item, `${path}[${index}]`));
    } else if (isObject(node)) {
      found.push(...referencesOf(node, path));
      for (const [key, value] of Object.entries(node)) {
        walk(value, `${path}.${key}`);
      }
    }
  };
  blocks.forEach((block, index) => walk(block.data, `blocks[${index}].data`));
  return found;
}

export function imageIds(blocks: { data: unknown }[]): Set<string> {
  return new Set(
    collectReferences(blocks)
      .filter((ref) => ref.kind === 'image')
      .map((ref) => ref.value),
  );
}