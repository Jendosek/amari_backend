export interface LookProduct {
    name: string;
    slug: string;
    price: number;
    oldPrice: number | null;
}

interface Look {
    productSlug?: string;
    [field: string]: unknown;
}

interface Tab {
    looks: Look[];
    [field: string]: unknown;
}

export function lookbookProductSlugs(
    blocks: { type: string; data: unknown }[],
): string[] {
    return blocks
        .filter((block) => block.type === 'lookbook')
        .flatMap((block) => (block.data as { tabs: Tab[] }).tabs)
        .flatMap((tab) => tab.looks.map((look) => look.productSlug))
        .filter((slug) => slug !== undefined);
}

export function attachLookProducts<T extends { type: string; data: unknown }>(
    blocks: T[],
    products: LookProduct[],
): T[] {
    const bySlug = new Map(products.map((p) => [p.slug, p]));
    return blocks.map((block) => {
        if (block.type !== 'lookbook') return block;
        const data = block.data as { tabs: Tab[] };
        const tabs = data.tabs
            .map((tab) => ({
                ...tab,
                looks: tab.looks.flatMap((look) => {
                    if (look.productSlug === undefined) return [look];
                    const product = bySlug.get(look.productSlug);
                    return product
                        ? [
                            {
                                ...look,
                                product: { ...product, isSale: product.oldPrice !== null },
                            },
                        ]
                        : [];
                }),
            }))
            .filter((tab) => tab.looks.length > 0);
        return { ...block, data: { ...data, tabs } };
    });
}