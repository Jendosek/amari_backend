import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Category, Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/slug';
import { MAX_CATEGORY_DEPTH } from './category.constants';
import { CategoryTreeNode } from './category-tree-node';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

@Injectable()
export class CategoriesService {
    constructor(private readonly prisma: PrismaService) { }

    async findTree(): Promise<CategoryTreeNode[]> {
        const categories = await this.prisma.category.findMany({
            orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        });
        return buildTree(categories);
    }

    async findSubtreeIds(slug: string): Promise<string[]> {
        const all = await this.prisma.category.findMany();
        const root = all.find((c) => c.slug === slug);
        if (!root) {
            throw new NotFoundException('Category not found');
        }
        return [root.id, ...descendantIds(root.id, all)];
    }

    async create(dto: CreateCategoryDto): Promise<Category> {
        const all = await this.prisma.category.findMany();
        const byId = new Map(all.map((c) => [c.id, c]));

        const parent = dto.parentId ? byId.get(dto.parentId) : undefined;
        if (dto.parentId && !parent) {
            throw new NotFoundException('Parent category not found');
        }
        if (parent && depthOf(parent.id, byId) + 1 > MAX_CATEGORY_DEPTH) {
            throw new BadRequestException(
                `Categories can be nested at most ${MAX_CATEGORY_DEPTH} levels deep`,
            );
        }

        assertNameFree(dto.name, parent?.id ?? null, all);

        const slug = dto.slug
            ? await this.assertSlugFree(dto.slug)
            : await this.generateSlug(dto.name, parent);

        return this.prisma.category.create({
            data: {
                name: dto.name,
                slug,
                parentId: parent?.id ?? null,
                sortOrder: dto.sortOrder ?? 0,
            },
        });
    }

    async update(id: string, dto: UpdateCategoryDto): Promise<Category> {
        const all = await this.prisma.category.findMany();
        const byId = new Map(all.map((c) => [c.id, c]));
        if (!byId.has(id)) {
            throw new NotFoundException('Category not found');
        }

        if (dto.parentId !== undefined) {
            this.assertCanMove(id, dto.parentId, all, byId);
        }
        const current = byId.get(id)!;
        const newParentId =
            dto.parentId !== undefined ? dto.parentId : current.parentId;
        assertNameFree(dto.name ?? current.name, newParentId, all, id);

        const slug =
            dto.slug !== undefined
                ? await this.assertSlugFree(dto.slug, id)
                : undefined;

        return this.prisma.category.update({
            where: { id },
            data: {
                name: dto.name,
                slug,
                parentId: dto.parentId,
                sortOrder: dto.sortOrder,
            },
        });
    }

    async remove(id: string): Promise<void> {
        const category = await this.prisma.category.findUnique({
            where: { id },
            include: { _count: { select: { children: true, products: true } } },
        });
        if (!category) {
            throw new NotFoundException('Category not found');
        }
        if (category._count.children > 0) {
            throw new ConflictException('Category has subcategories');
        }
        if (category._count.products > 0) {
            throw new ConflictException('Category has products');
        }

        try {
            await this.prisma.category.delete({ where: { id } });
        } catch (error) {
            if (
                error instanceof Prisma.PrismaClientKnownRequestError &&
                error.code === 'P2003'
            ) {
                throw new ConflictException('Category is not empty');
            }
            throw error;
        }
    }

    private assertCanMove(
        id: string,
        newParentId: string | null,
        all: Category[],
        byId: Map<string, Category>,
    ): void {
        if (newParentId === null) {
            return;
        }
        if (!byId.has(newParentId)) {
            throw new NotFoundException('Parent category not found');
        }
        if (newParentId === id || descendantIds(id, all).has(newParentId)) {
            throw new BadRequestException(
                'A category cannot be moved into itself or its subcategory',
            );
        }
        const newDepth = depthOf(newParentId, byId) + 1;
        if (newDepth + subtreeHeight(id, all) - 1 > MAX_CATEGORY_DEPTH) {
            throw new BadRequestException(
                `Categories can be nested at most ${MAX_CATEGORY_DEPTH} levels deep`,
            );
        }
    }

    private async generateSlug(name: string, parent?: Category): Promise<string> {
        const own = slugify(name);
        if (!own) {
            throw new BadRequestException(
                'Cannot build a slug from this name, pass the slug explicitly',
            );
        }
        const base = parent ? `${parent.slug}-${own}` : own;

        let slug = base;
        for (let n = 2; await this.slugExists(slug); n++) {
            slug = `${base}-${n}`;
        }
        return slug;
    }

    private async assertSlugFree(
        slug: string,
        exceptId?: string,
    ): Promise<string> {
        const existing = await this.prisma.category.findUnique({ where: { slug } });
        if (existing && existing.id !== exceptId) {
            throw new ConflictException('Slug is already taken');
        }
        return slug;
    }

    private async slugExists(slug: string): Promise<boolean> {
        return (await this.prisma.category.count({ where: { slug } })) > 0;
    }
}

export function buildTree(categories: Category[]): CategoryTreeNode[] {
    const nodes = new Map<string, CategoryTreeNode>();
    for (const { id, name, slug, sortOrder } of categories) {
        nodes.set(id, { id, name, slug, sortOrder, children: [] });
    }

    const roots: CategoryTreeNode[] = [];
    for (const category of categories) {
        const node = nodes.get(category.id)!;
        const parent = category.parentId ? nodes.get(category.parentId) : null;
        (parent ? parent.children : roots).push(node);
    }
    return roots;
}

export function assertNameFree(
    name: string,
    parentId: string | null,
    all: Category[],
    exceptId?: string,
): void {
    const taken = all.some(
        (c) =>
            c.id !== exceptId &&
            c.parentId === parentId &&
            c.name.toLowerCase() === name.toLowerCase(),
    );
    if (taken) {
        throw new ConflictException(
            'A category with this name already exists at this level',
        );
    }
}

export function depthOf(id: string, byId: Map<string, Category>): number {
    let depth = 0;
    for (let current = byId.get(id); current;) {
        depth++;
        current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return depth;
}

export function descendantIds(id: string, all: Category[]): Set<string> {
    const result = new Set<string>();
    const queue = [id];
    while (queue.length > 0) {
        const current = queue.shift()!;
        for (const c of all) {
            if (c.parentId === current && !result.has(c.id)) {
                result.add(c.id);
                queue.push(c.id);
            }
        }
    }
    return result;
}

export function subtreeHeight(id: string, all: Category[]): number {
    const children = all.filter((c) => c.parentId === id);
    return 1 + Math.max(0, ...children.map((c) => subtreeHeight(c.id, all)));
}