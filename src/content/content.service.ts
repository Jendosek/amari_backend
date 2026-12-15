import {
    BadRequestException,
    ConflictException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CloudinaryService } from '../uploads/cloudinary.service';
import { collectReferences, imageIds } from './content-references';
import {
    AdminContentPage,
    AdminContentPageListItem,
    ContentPageResponse,
} from './content-response';
import { validateBlocks, ValidBlock } from './content-validation';
import { SaveContentPageDto } from './dto/save-content-page';
import { attachLookProducts, lookbookProductSlugs } from './lookbook-products';

export const PROTECTED_PAGES = ['home', 'global'];

@Injectable()
export class ContentService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly cloudinary: CloudinaryService,
    ) { }

    // ---------- Store ----------

    async findPublished(slug: string): Promise<ContentPageResponse> {
        const page = await this.prisma.contentPage.findFirst({
            where: { slug, isPublished: true },
            select: {
                slug: true,
                title: true,
                seoDescription: true,
                blocks: {
                    where: { isVisible: true },
                    orderBy: { sortOrder: 'asc' },
                    select: { id: true, type: true, data: true },
                },
            },
        });
        if (!page) {
            throw new NotFoundException('Page not found');
        }

        const slugs = lookbookProductSlugs(page.blocks);
        const products =
            slugs.length > 0
                ? await this.prisma.product.findMany({
                    where: { slug: { in: slugs }, isActive: true },
                    select: { name: true, slug: true, price: true, oldPrice: true },
                })
                : [];

        return {
            ...page,
            blocks: attachLookProducts(page.blocks, products).map((block) => ({
                ...block,
                data: block.data as Record<string, unknown>,
            })),
        };
    }

    // ---------- Admin ----------

    async findAllForAdmin(): Promise<AdminContentPageListItem[]> {
        const pages = await this.prisma.contentPage.findMany({
            orderBy: { slug: 'asc' },
            select: {
                slug: true,
                title: true,
                isPublished: true,
                updatedAt: true,
                _count: { select: { blocks: true } },
            },
        });
        return pages.map(({ _count, ...page }) => ({
            ...page,
            blockCount: _count.blocks,
        }));
    }

    async findForAdmin(slug: string): Promise<AdminContentPage> {
        const page = await this.prisma.contentPage.findUnique({
            where: { slug },
            select: {
                slug: true,
                title: true,
                seoDescription: true,
                isPublished: true,
                updatedAt: true,
                blocks: {
                    orderBy: { sortOrder: 'asc' },
                    select: { id: true, type: true, isVisible: true, data: true },
                },
            },
        });
        if (!page) {
            throw new NotFoundException('Page not found');
        }
        return {
            ...page,
            blocks: page.blocks.map((block) => ({
                ...block,
                data: block.data as Record<string, unknown>,
            })),
        };
    }

    async validate(dto: SaveContentPageDto): Promise<ValidBlock[]> {
        const blocks = validateBlocks(dto.blocks);
        await this.assertReferences(blocks);
        return blocks;
    }

    async save(slug: string, dto: SaveContentPageDto): Promise<AdminContentPage> {
        const blocks = await this.validate(dto);

        const previous = await this.prisma.contentPage.findUnique({
            where: { slug },
            select: { blocks: { select: { data: true } } },
        });

        await this.prisma.$transaction(async (tx) => {
            const fields = {
                title: dto.title,
                seoDescription: dto.seoDescription ?? null,
                isPublished: dto.isPublished ?? true,
            };
            const page = await tx.contentPage.upsert({
                where: { slug },
                create: { slug, ...fields },
                update: fields,
            });
            await tx.contentBlock.deleteMany({ where: { pageId: page.id } });
            await tx.contentBlock.createMany({
                data: blocks.map((block, index) => ({
                    pageId: page.id,
                    type: block.type,
                    isVisible: block.isVisible,
                    sortOrder: index,
                    data: block.data as Prisma.InputJsonObject,
                })),
            });
        });

        if (previous) {
            await this.deleteUnusedImages(imageIds(previous.blocks));
        }
        return this.findForAdmin(slug);
    }

    async remove(slug: string): Promise<void> {
        if (PROTECTED_PAGES.includes(slug)) {
            throw new ConflictException(`Page "${slug}" can't be deleted`);
        }
        const page = await this.prisma.contentPage.findUnique({
            where: { slug },
            select: { id: true, blocks: { select: { data: true } } },
        });
        if (!page) {
            throw new NotFoundException('Page not found');
        }
        await this.prisma.contentPage.delete({ where: { id: page.id } });
        await this.deleteUnusedImages(imageIds(page.blocks));
    }

    private async assertReferences(blocks: ValidBlock[]): Promise<void> {
        const references = collectReferences(blocks);
        const slugsOf = (kind: 'category' | 'product') => [
            ...new Set(references.filter((r) => r.kind === kind).map((r) => r.value)),
        ];

        const [categories, products] = await Promise.all([
            this.prisma.category.findMany({
                where: { slug: { in: slugsOf('category') } },
                select: { slug: true },
            }),
            this.prisma.product.findMany({
                where: { slug: { in: slugsOf('product') } },
                select: { slug: true },
            }),
        ]);
        const existing = {
            category: new Set(categories.map((c) => c.slug)),
            product: new Set(products.map((p) => p.slug)),
        };
        const contentFolder = `${this.cloudinary.rootFolder}/content/`;

        const problems = references.flatMap((ref) => {
            if (ref.kind === 'image') {
                return ref.value.startsWith(contentFolder)
                    ? []
                    : [`${ref.path} must be a photo uploaded to the content folder`];
            }
            return existing[ref.kind].has(ref.value)
                ? []
                : [`${ref.path}: ${ref.kind} "${ref.value}" does not exist`];
        });

        if (problems.length > 0) {
            throw new BadRequestException({
                message: problems,
                error: 'Bad Request',
                statusCode: 400,
            });
        }
    }

    private async deleteUnusedImages(candidates: Set<string>): Promise<void> {
        const contentFolder = `${this.cloudinary.rootFolder}/content/`;
        const owned = [...candidates].filter((id) => id.startsWith(contentFolder));
        if (owned.length === 0) return;

        const allBlocks = await this.prisma.contentBlock.findMany({
            select: { data: true },
        });
        const used = imageIds(allBlocks);
        await Promise.all(
            owned
                .filter((id) => !used.has(id))
                .map((id) => this.cloudinary.deleteImage(id)),
        );
    }
}