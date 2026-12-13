import {
  Availability,
  CatalogDetailsEntity,
  toAvailability,
  toCatalogDetails,
} from './catalog-response';

describe('toAvailability', () => {
  it.each([
    [0, Availability.OUT],
    [1, Availability.LOW],
    [3, Availability.LOW],
    [4, Availability.IN_STOCK],
  ])('stock %i → %s', (stock, expected) => {
    expect(toAvailability(stock)).toBe(expected);
  });
});

describe('toCatalogDetails', () => {
  const product: CatalogDetailsEntity = {
    id: 'p1',
    name: 'Сукня',
    slug: 'suknia',
    description: 'Опис',
    composition: null,
    care: null,
    price: 100000,
    oldPrice: null,
    isNew: false,
    isBestseller: false,
    category: {
      name: 'Сукні',
      slug: 'zhinky-sukni',
      parent: { name: 'Жінки', slug: 'zhinky' },
    },
    colors: [
      {
        name: 'Чорний',
        hex: '#111111',
        images: [{ url: 'https://x/1.jpg' }],
        variants: [
          { id: 'v1', size: 'S', stock: 0 },
          { id: 'v2', size: 'M', stock: 10 },
        ],
      },
    ],
  };

  it('builds breadcrumbs from the top category down', () => {
    expect(toCatalogDetails(product, false).breadcrumbs).toEqual([
      { name: 'Жінки', slug: 'zhinky' },
      { name: 'Сукні', slug: 'zhinky-sukni' },
    ]);
  });

  it('hides the exact stock behind availability', () => {
    const sizes = toCatalogDetails(product, true).colors[0].sizes;

    expect(sizes).toEqual([
      { id: 'v1', size: 'S', availability: 'out' },
      { id: 'v2', size: 'M', availability: 'in_stock' },
    ]);
    expect(sizes.every((size) => !('stock' in size))).toBe(true);
  });
});