import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { matchAllWords, searchWords, TYPO_THRESHOLD } from './search-sql';
import { SearchSuggestResponse } from './search-response';

export const SEARCH_RESULTS_LIMIT = 500;
const SUGGEST_PRODUCTS = 5;
const SUGGEST_CATEGORIES = 3;

@Injectable()
export class SearchService {
  constructor(private readonly prisma: PrismaService) {}

  async findProductIds(
    query: string,
    limit = SEARCH_RESULTS_LIMIT,
  ): Promise<string[]> {
    const words = searchWords(query);
    if (words.length === 0) {
      return [];
    }
    const [, rows] = await this.prisma.$transaction([
      this.setTypoThreshold(),
      this.productIdsQuery(words, limit),
    ]);
    return rows.map((row) => row.id);
  }

  async suggest(query: string): Promise<SearchSuggestResponse> {
    const words = searchWords(query);
    if (words.length === 0) {
      return { products: [], categories: [] };
    }

    const categoryMatch = matchAllWords(Prisma.sql`c.name`, words);
    const [, productRows, categories] = await this.prisma.$transaction([
      this.setTypoThreshold(),
      this.productIdsQuery(words, SUGGEST_PRODUCTS),
      this.prisma.$queryRaw<SearchSuggestResponse['categories']>`
        SELECT c.name, c.slug, parent.name AS "parentName"
        FROM categories c
        LEFT JOIN categories parent ON parent.id = c.parent_id
        WHERE ${categoryMatch.where}
        ORDER BY ${categoryMatch.rank}, parent.sort_order NULLS FIRST, c.sort_order
        LIMIT ${SUGGEST_CATEGORIES}`,
    ]);

    const ids = productRows.map((row) => row.id);
    const products = await this.prisma.product.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        name: true,
        slug: true,
        price: true,
        oldPrice: true,
        colors: {
          orderBy: { sortOrder: 'asc' },
          take: 1,
          select: {
            images: {
              orderBy: { sortOrder: 'asc' },
              take: 1,
              select: { url: true },
            },
          },
        },
      },
    });

    const byId = new Map(products.map((p) => [p.id, p]));
    return {
      products: ids
        .map((id) => byId.get(id))
        .filter((p) => p !== undefined)
        .map((p) => ({
          name: p.name,
          slug: p.slug,
          price: p.price,
          oldPrice: p.oldPrice,
          imageUrl: p.colors[0]?.images[0]?.url ?? null,
        })),
      categories,
    };
  }

  private productIdsQuery(words: string[], limit: number) {
    const match = matchAllWords(Prisma.sql`name`, words);
    return this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM products
      WHERE is_active AND ${match.where}
      ORDER BY ${match.rank}, popularity DESC
      LIMIT ${limit}`;
  }

  private setTypoThreshold() {
    return this.prisma.$queryRaw`
      SELECT set_config('pg_trgm.word_similarity_threshold', ${String(TYPO_THRESHOLD)}, true)`;
  }
}