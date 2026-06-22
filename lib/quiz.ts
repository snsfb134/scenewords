import { QuizMode } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSessionUserFromCookies } from '@/lib/auth';

type QuizAnswerPayload = {
  contentId: string;
  level: number;
  studyMode?: 'word' | 'chunk' | 'scene';
  vocabularyItemId: string;
  selectedChoiceId?: string | null;
  userId?: string;
  choices: Array<{
    id: string;
    choiceText: string;
    isCorrect: boolean;
  }>;
};

type QuizAnswerResult = {
  persisted: boolean;
  isCorrect: boolean;
  correctChoiceId: string | null;
  correctChoiceText: string | null;
  correctChoiceIds: string[];
  sessionCompleted: boolean;
  totalCount: number;
  correctSolvedCount: number;
  nextLevel: number;
  progress?: {
    currentLevel: number;
    unlockedLevel: number;
    masteredWords: number;
    completedLevels: number[];
  };
};

function toNumberArray(value: unknown): number[] {
  if (Array.isArray(value)) {
    return value.filter((entry): entry is number => typeof entry === 'number');
  }

  if (typeof value === 'string' && value.length > 0) {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.filter((entry): entry is number => typeof entry === 'number') : [];
    } catch {
      return [];
    }
  }

  return [];
}

function serializeNumberArray(values: number[]) {
  return JSON.stringify(values);
}

function resolveCorrectChoice(choices: QuizAnswerPayload['choices']) {
  return choices.find((choice) => choice.isCorrect) ?? null;
}

function isModeAwareCorrectAnswer(payload: QuizAnswerPayload, correctChoice: { id: string; choiceText: string } | null) {
  if (payload.studyMode === 'chunk' || payload.studyMode === 'scene') {
    return payload.selectedChoiceId === payload.vocabularyItemId;
  }

  return Boolean(correctChoice && payload.selectedChoiceId === correctChoice.id);
}

function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

async function getOrCreateQuizSession(
  userId: string,
  contentId: string,
  level: number,
  totalCount: number,
  studyMode?: string,
) {
  const existing = await prisma.quizSession.findFirst({
    where: {
      userId,
      contentId,
      level,
      mode: QuizMode.level,
      isCompleted: false,
    },
    orderBy: { startedAt: 'desc' },
  });

  if (existing) {
    if (existing.totalCount !== totalCount) {
      return prisma.quizSession.update({
        where: { id: existing.id },
        data: { totalCount, ...(studyMode ? { studyMode } : {}) },
      });
    }

    return existing;
  }

  return prisma.quizSession.create({
    data: {
      userId,
      contentId,
      studyMode,
      level,
      mode: QuizMode.level,
      totalCount,
    },
  });
}

async function persistAnswer(payload: QuizAnswerPayload): Promise<QuizAnswerResult | null> {
  const user = payload.userId ? { id: payload.userId } : await getSessionUserFromCookies();
  if (!user) {
    return null;
  }

  const content = await prisma.content.findUnique({
    where: { id: payload.contentId },
    select: { id: true, totalLevels: true },
  });
  if (!content) {
    return null;
  }

  const item = await prisma.vocabularyItem.findUnique({
    where: { id: payload.vocabularyItemId },
    include: { choices: true },
  });
  if (!item) {
    return null;
  }

  const correctChoice = item.choices.find((choice) => choice.isCorrect) ?? null;
  const selectedChoiceId = payload.selectedChoiceId ?? null;
  const isCorrect = isModeAwareCorrectAnswer(payload, correctChoice);
  const totalCount = await prisma.vocabularyItem.count({
    where: { contentId: payload.contentId, level: payload.level },
  });
  const existingProgress = await prisma.userContentProgress.findUnique({
    where: {
      userId_contentId: {
        userId: user.id,
        contentId: payload.contentId,
      },
    },
  });
  const existingWordProgress = await prisma.userVocabularyProgress.findUnique({
    where: {
      userId_vocabularyItemId: {
        userId: user.id,
        vocabularyItemId: payload.vocabularyItemId,
      },
    },
    select: {
      correctCount: true,
      status: true,
    },
  });
  const masteredWordsDelta = isCorrect && (existingWordProgress?.correctCount ?? 0) === 0 ? 1 : 0;

  const session = await getOrCreateQuizSession(
    user.id,
    payload.contentId,
    payload.level,
    totalCount,
    payload.studyMode,
  );

  await prisma.quizAnswer.create({
    data: {
      quizSessionId: session.id,
      userId: user.id,
      contentId: payload.contentId,
      vocabularyItemId: payload.vocabularyItemId,
      selectedChoiceId,
      isCorrect,
    },
  });

  await prisma.quizSession.update({
    where: { id: session.id },
    data: {
      studyMode: payload.studyMode ?? session.studyMode,
      correctCount: { increment: isCorrect ? 1 : 0 },
      wrongCount: { increment: isCorrect ? 0 : 1 },
    },
  });

  await prisma.userVocabularyProgress.upsert({
    where: {
      userId_vocabularyItemId: {
        userId: user.id,
        vocabularyItemId: payload.vocabularyItemId,
      },
    },
    create: {
      userId: user.id,
      contentId: payload.contentId,
      vocabularyItemId: payload.vocabularyItemId,
      level: payload.level,
      correctCount: isCorrect ? 1 : 0,
      wrongCount: isCorrect ? 0 : 1,
      masteryStep: isCorrect ? 1 : 0,
      status: isCorrect ? 'learning' : 'new',
      lastStudiedAt: new Date(),
      nextReviewAt: isCorrect ? addDays(new Date(), 1) : addDays(new Date(), 3),
    },
    update: {
      level: payload.level,
      correctCount: { increment: isCorrect ? 1 : 0 },
      wrongCount: { increment: isCorrect ? 0 : 1 },
      ...(isCorrect ? { masteryStep: { increment: 1 } } : {}),
      status: isCorrect ? 'learning' : 'review_due',
      lastStudiedAt: new Date(),
      nextReviewAt: isCorrect ? addDays(new Date(), 1) : addDays(new Date(), 3),
    },
  });

  const submittedAnswers = await prisma.quizAnswer.findMany({
    where: {
      quizSessionId: session.id,
    },
    select: { vocabularyItemId: true, isCorrect: true },
  });

  const answeredIds = new Set(submittedAnswers.map((answer) => answer.vocabularyItemId));
  const correctAnsweredCount = submittedAnswers.filter((answer) => answer.isCorrect).length;
  const sessionCompleted = answeredIds.size >= totalCount && totalCount > 0;
  const shouldAdvanceLevel = payload.studyMode === 'word' || payload.studyMode === 'scene';

  let completedProgress: QuizAnswerResult['progress'] | undefined;

  if (sessionCompleted && !session.isCompleted) {
    await prisma.quizSession.update({
      where: { id: session.id },
      data: {
        isCompleted: true,
        completedAt: new Date(),
      },
    });

    const progress = await prisma.userContentProgress.findUnique({
      where: {
        userId_contentId: {
          userId: user.id,
          contentId: payload.contentId,
        },
      },
    });

    const completedLevels = Array.from(new Set([...toNumberArray(progress?.completedLevels), payload.level])).sort((a, b) => a - b);
    const nextLevel = Math.min(payload.level + 1, content.totalLevels);
    const serializedCompletedLevels = serializeNumberArray(completedLevels);

    completedProgress = {
      currentLevel: shouldAdvanceLevel ? Math.max(progress?.currentLevel ?? 1, nextLevel) : (progress?.currentLevel ?? 1),
      unlockedLevel: shouldAdvanceLevel ? Math.max(progress?.unlockedLevel ?? 1, nextLevel) : (progress?.unlockedLevel ?? 1),
      masteredWords: (progress?.masteredWords ?? 0) + masteredWordsDelta,
      completedLevels: shouldAdvanceLevel ? completedLevels : toNumberArray(progress?.completedLevels),
    };

    await prisma.userContentProgress.upsert({
      where: {
        userId_contentId: {
          userId: user.id,
          contentId: payload.contentId,
        },
      },
      create: {
        userId: user.id,
        contentId: payload.contentId,
        currentLevel: completedProgress.currentLevel,
        unlockedLevel: completedProgress.unlockedLevel,
        completedLevels: shouldAdvanceLevel ? serializedCompletedLevels : (progress?.completedLevels ?? '[]'),
        totalSolvedCount: 1,
        totalCorrectCount: isCorrect ? 1 : 0,
        totalWrongCount: isCorrect ? 0 : 1,
        masteredWords: completedProgress.masteredWords,
        lastStudiedAt: new Date(),
      },
      update: {
        currentLevel: completedProgress.currentLevel,
        unlockedLevel: completedProgress.unlockedLevel,
        completedLevels: shouldAdvanceLevel ? serializedCompletedLevels : (progress?.completedLevels ?? '[]'),
        masteredWords: completedProgress.masteredWords,
        totalSolvedCount: { increment: 1 },
        totalCorrectCount: { increment: isCorrect ? 1 : 0 },
        totalWrongCount: { increment: isCorrect ? 0 : 1 },
        lastStudiedAt: new Date(),
      },
    });
  } else {
    await prisma.userContentProgress.upsert({
      where: {
        userId_contentId: {
          userId: user.id,
          contentId: payload.contentId,
        },
    },
      create: {
        userId: user.id,
        contentId: payload.contentId,
        currentLevel: Math.max(existingProgress?.currentLevel ?? 1, payload.level),
        unlockedLevel: existingProgress?.unlockedLevel ?? payload.level,
        totalSolvedCount: 1,
        totalCorrectCount: isCorrect ? 1 : 0,
        totalWrongCount: isCorrect ? 0 : 1,
        masteredWords: masteredWordsDelta,
        completedLevels: '[]',
        lastStudiedAt: new Date(),
      },
      update: {
        currentLevel: Math.max(existingProgress?.currentLevel ?? 1, payload.level),
        totalSolvedCount: { increment: 1 },
        totalCorrectCount: { increment: isCorrect ? 1 : 0 },
        totalWrongCount: { increment: isCorrect ? 0 : 1 },
        masteredWords: { increment: masteredWordsDelta },
        lastStudiedAt: new Date(),
      },
    });
  }

  const progress = await prisma.userContentProgress.findUnique({
    where: {
      userId_contentId: {
        userId: user.id,
        contentId: payload.contentId,
      },
    },
  });

  return {
    persisted: true,
    isCorrect,
    correctChoiceId: correctChoice?.id ?? null,
    correctChoiceText: correctChoice?.choiceText ?? null,
    correctChoiceIds: item.choices.filter((choice) => choice.isCorrect).map((choice) => choice.id),
    sessionCompleted,
    totalCount,
    correctSolvedCount: correctAnsweredCount,
    nextLevel: Math.min(payload.level + 1, content.totalLevels),
    progress: progress
      ? {
          currentLevel: progress.currentLevel,
          unlockedLevel: progress.unlockedLevel,
          masteredWords: progress.masteredWords,
          completedLevels: toNumberArray(progress.completedLevels),
        }
      : completedProgress,
  };
}

export async function submitQuizAnswer(payload: QuizAnswerPayload): Promise<QuizAnswerResult> {
  try {
    const persisted = await persistAnswer(payload);
    if (persisted) {
      return persisted;
    }
  } catch {
    // fall back to a purely local result below
  }

  const correctChoice = resolveCorrectChoice(payload.choices);
  const isCorrect = Boolean(correctChoice && payload.selectedChoiceId === correctChoice.id);

  return {
    persisted: false,
    isCorrect,
    correctChoiceId: payload.studyMode === 'chunk' || payload.studyMode === 'scene' ? payload.vocabularyItemId : correctChoice?.id ?? null,
    correctChoiceText:
      payload.studyMode === 'chunk' || payload.studyMode === 'scene'
        ? payload.choices.find((choice) => choice.id === payload.vocabularyItemId)?.choiceText ?? correctChoice?.choiceText ?? null
        : correctChoice?.choiceText ?? null,
    correctChoiceIds:
      payload.studyMode === 'chunk' || payload.studyMode === 'scene'
        ? [payload.vocabularyItemId]
        : correctChoice
          ? [correctChoice.id]
          : [],
    sessionCompleted: false,
    totalCount: payload.choices.length,
    correctSolvedCount: isCorrect ? 1 : 0,
    nextLevel: payload.level + 1,
  };
}
