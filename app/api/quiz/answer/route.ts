import { NextResponse } from 'next/server';
import { getSessionUserFromCookies } from '@/lib/auth';
import { submitQuizAnswer } from '@/lib/quiz';

export async function POST(request: Request) {
  const body = (await request.json()) as {
    contentId?: string;
    level?: number;
    studyMode?: 'word' | 'chunk' | 'scene';
    vocabularyItemId?: string;
    selectedChoiceId?: string | null;
    choices?: Array<{
      id: string;
      choiceText: string;
      isCorrect: boolean;
    }>;
  };

  if (!body.contentId || !body.vocabularyItemId || typeof body.level !== 'number' || !Array.isArray(body.choices)) {
    return NextResponse.json({ message: 'Invalid quiz payload' }, { status: 400 });
  }

  const result = await submitQuizAnswer({
    contentId: body.contentId,
    level: body.level,
    studyMode: body.studyMode,
    vocabularyItemId: body.vocabularyItemId,
    selectedChoiceId: body.selectedChoiceId ?? null,
    userId: (await getSessionUserFromCookies())?.id,
    choices: body.choices,
  });

  return NextResponse.json(result);
}
