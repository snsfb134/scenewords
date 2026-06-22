import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function loadAuthUsers() {
  const raw = await readFile(new URL('../data/auth-users.json', import.meta.url), 'utf8');
  return JSON.parse(raw) as Array<{
    id: string;
    name: string;
    email: string;
    password: string;
    role?: 'admin' | 'user' | 'tester';
    subtitle: string;
    profileLevel: string;
    profileBadge: string;
  }>;
}

async function main() {
  const authUsers = await loadAuthUsers();

  for (const user of authUsers) {
    await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.role ?? 'tester',
      },
      create: {
        email: user.email,
        name: user.name,
        role: user.role ?? 'tester',
      },
    });
  }

  console.log('Seeded auth users.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
