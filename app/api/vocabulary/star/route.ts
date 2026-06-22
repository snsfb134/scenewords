import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db';
import { getSessionUserFromCookies } from '@/lib/auth';

export async function POST(request: Request) {
  const user = await getSessionUserFromCookies();
  if (!user) {
    return NextResponse.json({ ok: false, message: 'Unauthorized' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { wordId?: string; starred?: boolean } | null;
  if (!body?.wordId || typeof body.starred !== 'boolean') {
    return NextResponse.json({ ok: false, message: 'Invalid payload' }, { status: 400 });
  }

  const vocabularyItem = await prisma.vocabularyItem.findUnique({
    where: { id: body.wordId },
    select: { id: true, contentId: true, level: true },
  });

  if (!vocabularyItem) {
    return NextResponse.json({ ok: false, message: 'Word not found' }, { status: 404 });
  }

  const progress = await prisma.userVocabularyProgress.upsert({
    where: {
      userId_vocabularyItemId: {
        userId: user.id,
        vocabularyItemId: vocabularyItem.id,
      },
    },
    create: {
      userId: user.id,
      contentId: vocabularyItem.contentId,
      vocabularyItemId: vocabularyItem.id,
      level: vocabularyItem.level,
      starred: body.starred,
    },
    update: {
      contentId: vocabularyItem.contentId,
      level: vocabularyItem.level,
      starred: body.starred,
    },
  });

  return NextResponse.json({ ok: true, starred: progress.starred });
}
