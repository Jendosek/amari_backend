import { collectReferences, imageIds } from './content-references';

const image = (id: string) => ({
  url: `https://x.com/${id}.jpg`,
  publicId: id,
  alt: 'a',
});

describe('collectReferences', () => {
  it('finds images, links and lookbook products at any depth', () => {
    const blocks = [
      {
        data: {
          slides: [
            {
              imageDesktop: image('amari-dev/content/hero'),
              link: { type: 'category', slug: 'zhinky' },
            },
          ],
        },
      },
      {
        data: {
          tabs: [{ looks: [{ image: image('look'), productSlug: 'muza' }] }],
          link: {
            type: 'catalog',
            query: { category: 'choloviky', sale: true },
          },
        },
      },
      { data: { link: { type: 'external', url: 'https://instagram.com' } } },
    ];

    const found = collectReferences(blocks);

    expect(found).toHaveLength(5);
    expect(found).toEqual(
      expect.arrayContaining([
        {
          kind: 'image',
          path: 'blocks[0].data.slides[0].imageDesktop.publicId',
          value: 'amari-dev/content/hero',
        },
        {
          kind: 'category',
          path: 'blocks[0].data.slides[0].link.slug',
          value: 'zhinky',
        },
        {
          kind: 'image',
          path: 'blocks[1].data.tabs[0].looks[0].image.publicId',
          value: 'look',
        },
        {
          kind: 'product',
          path: 'blocks[1].data.tabs[0].looks[0].productSlug',
          value: 'muza',
        },
        {
          kind: 'category',
          path: 'blocks[1].data.link.query.category',
          value: 'choloviky',
        },
      ]),
    );
  });

  it('collects unique image ids', () => {
    const blocks = [
      { data: { a: image('one'), b: [image('one'), image('two')] } },
    ];

    expect([...imageIds(blocks)]).toEqual(['one', 'two']);
  });
});