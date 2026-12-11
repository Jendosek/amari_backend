import { Category } from '../generated/prisma/client';
import { buildTree } from './categories.service';

const category = (
  id: string,
  name: string,
  parentId: string | null = null,
): Category => ({
  id,
  name,
  slug: id,
  parentId,
  sortOrder: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
});

describe('buildTree', () => {
  it('nests categories under their parents at any depth', () => {
    const tree = buildTree([
      category('women', 'Жінки'),
      category('men', 'Чоловіки'),
      category('dresses', 'Сукні', 'women'),
      category('maxi', 'Максі', 'dresses'),
    ]);

    expect(tree.map((node) => node.id)).toEqual(['women', 'men']);
    expect(tree[0].children[0].id).toBe('dresses');
    expect(tree[0].children[0].children[0].id).toBe('maxi');
    expect(tree[1].children).toEqual([]);
  });

  it('keeps the input order inside each level', () => {
    const tree = buildTree([
      category('women', 'Жінки'),
      category('b', 'B', 'women'),
      category('a', 'A', 'women'),
    ]);

    expect(tree[0].children.map((node) => node.id)).toEqual(['b', 'a']);
  });
});