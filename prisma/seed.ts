import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import * as argon2 from 'argon2';
import { PrismaClient, Role } from '../src/generated/prisma/client';
import { slugify } from '../src/common/slug';

const CATEGORIES: { name: string; children: string[] }[] = [
  {
    name: 'Жінки',
    children: [
      'Сукні',
      'Топи та футболки',
      'Сорочки та блузи',
      'Светри та кардигани',
      'Джинси',
      'Штани',
      'Спідниці',
      'Куртки та пальта',
      'Взуття',
      'Аксесуари',
    ],
  },
  {
    name: 'Чоловіки',
    children: [
      'Футболки',
      'Сорочки',
      'Худі та світшоти',
      'Джинси',
      'Штани',
      'Куртки та пальта',
      'Взуття',
      'Аксесуари',
    ],
  },
  {
    name: 'Діти',
    children: ['Дівчатка', 'Хлопчики', 'Взуття'],
  },
];

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: requireEnv('DATABASE_URL') }),
});

async function main() {
  await seedAdmin();
  await seedCategories();
}

async function seedAdmin() {
  const email = requireEnv('ADMIN_EMAIL').trim().toLowerCase();
  const password = requireEnv('ADMIN_PASSWORD');
  if (password.length < 8) {
    throw new Error('ADMIN_PASSWORD must be at least 8 characters');
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({ where: { email }, data: { role: Role.ADMIN } });
    console.log(`Admin ${email}: already exists, role ensured`);
    return;
  }

  if (await prisma.user.findUnique({ where: { username: 'admin' } })) {
    throw new Error(
      'Username "admin" is taken by another user: rename that user or change ADMIN_EMAIL',
    );
  }

  await prisma.user.create({
    data: {
      email,
      username: 'admin',
      passwordHash: await argon2.hash(password),
      role: Role.ADMIN,
    },
  });
  console.log(`Admin ${email}: created`);
}

async function seedCategories() {
  let created = 0;
  for (const [index, top] of CATEGORIES.entries()) {
    const parent = await upsertCategory(
      top.name,
      slugify(top.name),
      null,
      index,
    );
    created += parent.created ? 1 : 0;

    for (const [childIndex, name] of top.children.entries()) {
      const slug = `${parent.slug}-${slugify(name)}`;
      const child = await upsertCategory(name, slug, parent.id, childIndex);
      created += child.created ? 1 : 0;
    }
  }
  console.log(`Categories: ${created} created, the rest already existed`);
}

async function upsertCategory(
  name: string,
  slug: string,
  parentId: string | null,
  sortOrder: number,
) {
  const existing = await prisma.category.findUnique({ where: { slug } });
  if (existing) {
    return { ...existing, created: false };
  }
  const category = await prisma.category.create({
    data: { name, slug, parentId, sortOrder },
  });
  return { ...category, created: true };
}

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set in .env`);
  }
  return value;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());