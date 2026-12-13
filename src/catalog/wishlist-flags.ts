import { PrismaService } from '../prisma/prisma.service';

export async function loadWishlistIds(
  prisma: PrismaService,
  userId: string | undefined,
  productIds: string[],
): Promise<Set<string>> {
  if (!userId || productIds.length === 0) {
    return new Set();
  }
  const items = await prisma.wishlistItem.findMany({
    where: { userId, productId: { in: productIds } },
    select: { productId: true },
  });
  return new Set(items.map((item) => item.productId));
}