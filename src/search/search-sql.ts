import { Prisma } from '../generated/prisma/client';

export const TYPO_THRESHOLD = 0.45;

const MAX_WORDS = 5;

export function searchWords(query: string): string[] {
  const words = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 2);
  return [...new Set(words)].slice(0, MAX_WORDS);
}

export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, '\\$&');
}

export function matchAllWords(column: Prisma.Sql, words: string[]) {
  const conditions = words.map(
    (word) =>
      Prisma.sql`(${column} ILIKE ${`%${escapeLike(word)}%`} OR ${word} <% ${column})`,
  );
  const score = words.map(
    (word) => Prisma.sql`word_similarity(${word}, ${column})`,
  );
  return {
    where: Prisma.join(conditions, ' AND '),
    rank: Prisma.sql`(${column} ILIKE ${`${escapeLike(words[0])}%`}) DESC, (${Prisma.join(score, ' + ')}) DESC`,
  };
}