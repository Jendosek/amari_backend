import { attachLookProducts, lookbookProductSlugs } from './lookbook-products';

describe('lookbook products', () => {
    const look = (productSlug: string) => ({ image: { url: 'u' }, productSlug });
    const photoOnly = { image: { url: 'u' }, title: 'Міська муза' };
    const blocks = [
        { type: 'heroSlider', data: { slides: [] } },
        {
            type: 'lookbook',
            data: {
                title: 'Нові образи вже тут',
                tabs: [
                    {
                        label: 'Жінки',
                        looks: [photoOnly, look('muza'), look('archived')],
                    },
                    { label: 'Чоловіки', looks: [look('gone')] },
                ],
            },
        },
    ];

    it('lists the product slugs of the looks that have one', () => {
        expect(lookbookProductSlugs(blocks)).toEqual(['muza', 'archived', 'gone']);
    });

    it('adds current name and price, drops looks whose product is gone', () => {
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
                        photoOnly,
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