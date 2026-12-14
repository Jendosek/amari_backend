import { attachLookProducts, lookbookProductSlugs } from './lookbook-products';

describe('lookbook products', () => {
  const look = (productSlug: string) => ({ image: { url: 'u' }, productSlug });
  const blocks = [
    { type: 'heroSlider', data: { slides: [] } },
    {
      type: 'lookbook',
      data: {
        title: 'Нові образи вже тут',
        tabs: [
          { label: 'Жінки', looks: [look('muza'), look('archived')] },
          { label: 'Чоловіки', looks: [look('gone')] },
        ],
      },
    },
  ];

  it('lists the product slugs of all looks', () => {
    expect(lookbookProductSlugs(blocks)).toEqual(['muza', 'archived', 'gone']);
  });

  it('adds current name and price, drops looks and tabs without a product', () => {
    const [hero, lookbook] = attachLookProducts(blocks, [
      { name: 'Міська муза', slug: 'muza', price: 1665000, oldPrice: null },
    ]);

    expect(hero).toBe(blocks[0]);
    expect(lookbook.data).toEqual({
      title: 'Нові образи вже тут',
      tabs: [
        {
          label: 'Жінки',
          looks: [
            {
              ...look('muza'),
              product: {
                name: 'Міська муза',
                slug: 'muza',
                price: 1665000,
                oldPrice: null,
                isSale: false,
              },
            },
          ],
        },
      ],
    });
  });
});