import {
    BadRequestException,
    ConflictException,
    NotFoundException,
} from '@nestjs/common';
import { Category } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
    buildTree,
    CategoriesService,
    depthOf,
    descendantIds,
    subtreeHeight,
} from './categories.service';

const category = (
    id: string,
    name: string,
    parentId: string | null = null,
    slug = id,
): Category => ({
    id,
    name,
    slug,
    parentId,
    sortOrder: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
});

// women > dresses > maxi, men
const tree = [
    category('women', 'Жінки', null, 'zhinky'),
    category('men', 'Чоловіки', null, 'choloviky'),
    category('dresses', 'Сукні', 'women', 'zhinky-sukni'),
    category('maxi', 'Максі', 'dresses', 'zhinky-sukni-maksi'),
];
const byId = new Map(tree.map((c) => [c.id, c]));

describe('buildTree', () => {
    it('nests categories under their parents at any depth', () => {
        const result = buildTree(tree);

        expect(result.map((node) => node.id)).toEqual(['women', 'men']);
        expect(result[0].children[0].id).toBe('dresses');
        expect(result[0].children[0].children[0].id).toBe('maxi');
        expect(result[1].children).toEqual([]);
    });

    it('keeps the input order inside each level', () => {
        const result = buildTree([
            category('women', 'Жінки'),
            category('b', 'B', 'women'),
            category('a', 'A', 'women'),
        ]);

        expect(result[0].children.map((node) => node.id)).toEqual(['b', 'a']);
    });
});

describe('tree helpers', () => {
    it('depthOf counts levels from the top', () => {
        expect(depthOf('women', byId)).toBe(1);
        expect(depthOf('dresses', byId)).toBe(2);
        expect(depthOf('maxi', byId)).toBe(3);
    });

    it('descendantIds finds children at any depth', () => {
        expect([...descendantIds('women', tree)].sort()).toEqual([
            'dresses',
            'maxi',
        ]);
        expect(descendantIds('men', tree).size).toBe(0);
    });

    it('subtreeHeight counts levels below and including the category', () => {
        expect(subtreeHeight('women', tree)).toBe(3);
        expect(subtreeHeight('maxi', tree)).toBe(1);
    });
});

describe('CategoriesService', () => {
    let prisma: {
        category: {
            findMany: jest.Mock;
            findUnique: jest.Mock;
            count: jest.Mock;
            create: jest.Mock;
            update: jest.Mock;
            delete: jest.Mock;
        };
    };
    let service: CategoriesService;
    const twoLevels = tree.filter((c) => c.id !== 'maxi');

    beforeEach(() => {
        prisma = {
            category: {
                findMany: jest.fn().mockResolvedValue(twoLevels),
                findUnique: jest.fn().mockResolvedValue(null),
                count: jest.fn().mockResolvedValue(0),
                create: jest.fn((args: { data: object }) => args.data),
                update: jest.fn((args: { data: object }) => args.data),
                delete: jest.fn(),
            },
        };
        service = new CategoriesService(prisma as unknown as PrismaService);
    });

    describe('findSubtreeIds', () => {
        it('returns the category with its subcategories', async () => {
            await expect(service.findSubtreeIds('zhinky')).resolves.toEqual([
                'women',
                'dresses',
            ]);
        });

        it('returns 404 for an unknown slug', async () => {
            await expect(service.findSubtreeIds('nope')).rejects.toThrow(
                NotFoundException,
            );
        });
    });

    describe('create', () => {
        it('builds the slug from the parent slug and the name', async () => {
            await service.create({ name: 'Сукні та спідниці', parentId: 'women' });

            expect(prisma.category.create).toHaveBeenCalledWith({
                data: {
                    name: 'Сукні та спідниці',
                    slug: 'zhinky-sukni-ta-spidnytsi',
                    parentId: 'women',
                    sortOrder: 0,
                },
            });
        });

        it('adds a number when the generated slug is taken', async () => {
            prisma.category.count
                .mockResolvedValueOnce(1)
                .mockResolvedValueOnce(1)
                .mockResolvedValueOnce(0);

            await service.create({ name: 'Штани', parentId: 'women' });

            expect(prisma.category.create.mock.calls[0][0].data.slug).toBe(
                'zhinky-shtany-3',
            );
        });

        it('rejects a duplicate name at the same level', async () => {
            await expect(
                service.create({ name: 'сукні', parentId: 'women' }),
            ).rejects.toThrow('already exists at this level');
        });

        it('allows the same name under another parent', async () => {
            await service.create({ name: 'Сукні', parentId: 'men' });

            expect(prisma.category.create).toHaveBeenCalled();
        });

        it('rejects an explicit slug that is already taken', async () => {
            prisma.category.findUnique.mockResolvedValue(twoLevels[0]);

            await expect(
                service.create({ name: 'Жінки 2', slug: 'zhinky' }),
            ).rejects.toThrow(ConflictException);
        });

        it('rejects nesting deeper than MAX_CATEGORY_DEPTH', async () => {
            await expect(
                service.create({ name: 'Максі', parentId: 'dresses' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('rejects an unknown parent', async () => {
            await expect(
                service.create({ name: 'X', parentId: 'missing' }),
            ).rejects.toThrow(NotFoundException);
        });

        it('rejects a name that gives an empty slug', async () => {
            await expect(service.create({ name: '!!!' })).rejects.toThrow(
                'Cannot build a slug',
            );
        });
    });

    describe('update', () => {
        it('moves a category to the top level with parentId: null', async () => {
            await service.update('dresses', { parentId: null });

            expect(prisma.category.update.mock.calls[0][0].data.parentId).toBeNull();
        });

        it('does not let a category become its own descendant', async () => {
            await expect(
                service.update('women', { parentId: 'dresses' }),
            ).rejects.toThrow('cannot be moved into itself');
        });

        it('rejects a move that makes the subtree too deep', async () => {
            await expect(
                service.update('women', { parentId: 'men' }),
            ).rejects.toThrow(BadRequestException);
        });

        it('keeps the slug when only the name changes', async () => {
            await service.update('men', { name: 'Для чоловіків' });

            expect(prisma.category.update.mock.calls[0][0].data.slug).toBeUndefined();
        });
    });

    describe('remove', () => {
        const withCounts = (children: number, products: number) => ({
            ...twoLevels[0],
            _count: { children, products },
        });

        it('deletes an empty category', async () => {
            prisma.category.findUnique.mockResolvedValue(withCounts(0, 0));

            await service.remove('women');

            expect(prisma.category.delete).toHaveBeenCalledWith({
                where: { id: 'women' },
            });
        });

        it.each([
            [withCounts(1, 0), 'Category has subcategories'],
            [withCounts(0, 3), 'Category has products'],
        ])('refuses to delete a non-empty category', async (found, message) => {
            prisma.category.findUnique.mockResolvedValue(found);

            await expect(service.remove('women')).rejects.toThrow(message);
            expect(prisma.category.delete).not.toHaveBeenCalled();
        });
    });
});