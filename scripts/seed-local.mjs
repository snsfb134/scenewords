import { readFile } from 'node:fs/promises';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function loadAuthUsers() {
  const raw = await readFile(new URL('../data/auth-users.json', import.meta.url), 'utf8');
  return JSON.parse(raw);
}

async function main() {
  const authUsers = await loadAuthUsers();
  const contents = await prisma.content.findMany({
    where: {
      slug: {
        in: ['intern', 'kelly-sample'],
      },
    },
    select: { id: true, slug: true },
  });

  const contentIds = new Map(contents.map((content) => [content.slug, content.id]));

  for (const user of authUsers) {
    const seededUser = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        name: user.name,
        role: user.email === 'jerry@scenewords.test' ? 'admin' : 'tester',
      },
      create: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.email === 'jerry@scenewords.test' ? 'admin' : 'tester',
      },
    });

    for (const contentSlug of ['intern', 'kelly-sample']) {
      const contentId = contentIds.get(contentSlug);
      if (!contentId) continue;

      await prisma.userContentProgress.upsert({
        where: {
          userId_contentId: {
            userId: seededUser.id,
            contentId,
          },
        },
        update: {
          currentLevel: 1,
          unlockedLevel: 1,
          completedLevels: '[]',
          masteredWords: 0,
        },
        create: {
          userId: seededUser.id,
          contentId,
          currentLevel: 1,
          unlockedLevel: 1,
          completedLevels: '[]',
          masteredWords: 0,
        },
      });
    }
  }

  console.log('Seeded local SQLite database.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
