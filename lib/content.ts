import { prisma } from '@/lib/db';
import { getSessionUserFromCookies } from '@/lib/auth';
import type { ContentSummary, VocabularySummary } from '@/lib/types';

const CONTENT_DISPLAY_LABELS: Record<string, string> = {
  intern: '인턴영화',
  'kelly-sample': '캘리샘브이로그',
};

export function getContentDisplayLabel(slug: string, fallbackTitle: string) {
  return CONTENT_DISPLAY_LABELS[slug] ?? fallbackTitle;
}

async function getCompletedQuizLevelsByMode(contentId: string, userId?: string) {
  const empty = {
    word: new Set<number>(),
    chunk: new Set<number>(),
    scene: new Set<number>(),
  };

  if (!userId) return empty;

  const sessions = await prisma.quizSession.findMany({
    where: {
      userId,
      contentId,
      isCompleted: true,
      studyMode: { in: ['word', 'chunk', 'scene'] },
    },
    select: {
      level: true,
      studyMode: true,
    },
  });

  for (const session of sessions) {
    if (session.studyMode === 'word') {
      empty.word.add(session.level ?? 0);
    } else if (session.studyMode === 'chunk') {
      empty.chunk.add(session.level ?? 0);
    } else if (session.studyMode === 'scene') {
      empty.scene.add(session.level ?? 0);
    }
  }

  return empty;
}

async function getVocabularyStatsByContentId(contentIds: string[]) {
  if (contentIds.length === 0) return new Map<string, { totalWords: number; totalLevels: number }>();

  const rows = await prisma.vocabularyItem.groupBy({
    by: ['contentId', 'level'],
    where: { contentId: { in: contentIds } },
    _count: { _all: true },
    orderBy: [{ contentId: 'asc' }, { level: 'asc' }],
  });

  const stats = new Map<string, { totalWords: number; levels: Set<number> }>();
  for (const row of rows) {
    const entry = stats.get(row.contentId) ?? { totalWords: 0, levels: new Set<number>() };
    entry.totalWords += row._count._all;
    entry.levels.add(row.level);
    stats.set(row.contentId, entry);
  }

  return new Map(
    Array.from(stats.entries()).map(([contentId, value]) => [
      contentId,
      { totalWords: value.totalWords, totalLevels: value.levels.size },
    ]),
  );
}

export async function getContents(): Promise<ContentSummary[]> {
  try {
    const contents = await prisma.content.findMany({ orderBy: { createdAt: 'asc' } });
    const stats = await getVocabularyStatsByContentId(contents.map((content) => content.id));
    return contents.map((content) => ({
      id: content.id,
      slug: content.slug,
      title: content.title,
      type: content.type,
      description: content.description ?? '',
      totalWords: stats.get(content.id)?.totalWords ?? content.totalWords,
      totalLevels: stats.get(content.id)?.totalLevels ?? content.totalLevels,
      wordsPerLevel: content.wordsPerLevel,
      visibility: content.visibility,
    }));
  } catch {
    return [];
  }
}

export async function getContentBySlug(slug: string): Promise<ContentSummary | null> {
  try {
    const contents = await getContents();
    return contents.find((content) => content.slug === slug) ?? null;
  } catch {
    return null;
  }
}

export async function getUserContentProgress(
  contentId: string,
  userId?: string,
): Promise<{
  currentLevel: number;
  unlockedLevel: number;
  masteredWords: number;
  reviewDueCount: number;
  completedLevels: number[];
}> {
  try {
    const user = userId ? { id: userId } : await getSessionUserFromCookies();
    if (!user) {
      return {
        currentLevel: 1,
        unlockedLevel: 1,
        masteredWords: 0,
        reviewDueCount: 0,
      completedLevels: [],
      };
    }

    const completedByMode = await getCompletedQuizLevelsByMode(contentId, user.id);
    const completedProgressLevels = Array.from(new Set([...completedByMode.word, ...completedByMode.scene]))
      .filter((level) => level > 0)
      .sort((a, b) => a - b);
    const contentInfo = await prisma.content.findUnique({
      where: { id: contentId },
      select: { totalLevels: true },
    });
    const nextLevel = completedProgressLevels.length > 0 ? Math.max(...completedProgressLevels) + 1 : 1;
    const unlockedLevel = contentInfo ? Math.min(nextLevel, contentInfo.totalLevels) : nextLevel;
    const currentLevel = unlockedLevel;

    const reviewDueCount = await prisma.userVocabularyProgress.count({
      where: {
        userId: user.id,
        contentId,
        OR: [
          { status: 'review_due' },
          { nextReviewAt: { lte: new Date() } },
        ],
      },
    });

    const progress = await prisma.userContentProgress.findUnique({
      where: {
        userId_contentId: {
          userId: user.id,
          contentId,
        },
      },
    });

    return {
      currentLevel,
      unlockedLevel,
      masteredWords: progress?.masteredWords ?? 0,
      reviewDueCount,
      completedLevels: completedProgressLevels,
    };
  } catch {
    return {
      currentLevel: 1,
      unlockedLevel: 1,
      masteredWords: 0,
      reviewDueCount: 0,
      completedLevels: [],
    };
  }
}

export type UserLevelProgressSummary = {
  level: number;
  wordCount: number;
  learnedWords: number;
  masteredWords: number;
  reviewDueCount: number;
  completed: boolean;
  wordCompleted: boolean;
  chunkCompleted: boolean;
  sceneCompleted: boolean;
  status: 'open' | 'locked';
};

export function getNextRequiredLevel(levelSummaries: Array<{ level: number; completed: boolean }>, totalLevels: number) {
  if (totalLevels <= 0) return 1;

  const completedLevels = new Set(levelSummaries.filter((entry) => entry.completed).map((entry) => entry.level));
  for (let level = 1; level <= totalLevels; level += 1) {
    if (!completedLevels.has(level)) return level;
  }

  return totalLevels;
}

export function getProgressPercentFromLevels(
  {
    masteredWords,
    totalWords,
    completedLevels,
    totalLevels,
  }: {
    masteredWords: number;
    totalWords: number;
    completedLevels: number[];
    totalLevels: number;
  },
) {
  const wordProgressPercent = totalWords > 0 ? Math.min(100, Math.max(0, Math.round((masteredWords / totalWords) * 100))) : 0;
  const levelProgressPercent = totalLevels > 0 ? Math.min(100, Math.max(0, Math.round(((completedLevels.length ?? 0) / totalLevels) * 100))) : 0;
  return Math.round((wordProgressPercent + levelProgressPercent) / 2);
}

export async function getUserLevelProgressSummaries(contentId: string, userId?: string): Promise<UserLevelProgressSummary[]> {
  try {
    const contentProgress = await getUserContentProgress(contentId, userId);
    const completedByMode = await getCompletedQuizLevelsByMode(contentId, userId);
    const [levelRows, progressRows] = await Promise.all([
      prisma.vocabularyItem.groupBy({
        by: ['level'],
        where: { contentId },
        _count: { _all: true },
        orderBy: [{ level: 'asc' }],
      }),
      userId
        ? prisma.userVocabularyProgress.findMany({
            where: {
              userId,
              contentId,
            },
            select: {
              level: true,
              status: true,
              nextReviewAt: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const learnedByLevel = new Map<number, number>();
    const masteredByLevel = new Map<number, number>();
    const reviewDueByLevel = new Map<number, number>();
    const now = new Date();

    for (const row of progressRows) {
      learnedByLevel.set(row.level, (learnedByLevel.get(row.level) ?? 0) + 1);
      if (row.status === 'mastered') {
        masteredByLevel.set(row.level, (masteredByLevel.get(row.level) ?? 0) + 1);
      }
      if (row.status === 'review_due' || (row.nextReviewAt && row.nextReviewAt <= now)) {
        reviewDueByLevel.set(row.level, (reviewDueByLevel.get(row.level) ?? 0) + 1);
      }
    }

    return levelRows.map((row) => {
      const wordCount = row._count._all;
      const learnedWords = learnedByLevel.get(row.level) ?? 0;
      const masteredWords = masteredByLevel.get(row.level) ?? 0;
      const reviewDueCount = reviewDueByLevel.get(row.level) ?? 0;
      const wordCompleted = completedByMode.word.has(row.level);
      const chunkCompleted = completedByMode.chunk.has(row.level);
      const sceneCompleted = completedByMode.scene.has(row.level);
      const completed = sceneCompleted;

      return {
        level: row.level,
        wordCount,
        learnedWords,
        masteredWords,
        reviewDueCount,
        completed,
        wordCompleted,
        chunkCompleted,
        sceneCompleted,
        status: row.level <= contentProgress.unlockedLevel ? 'open' : 'locked',
      };
    });
  } catch {
    return [];
  }
}

export async function getLevelSummaries(contentId: string, userId?: string) {
  try {
    const progress = await getUserContentProgress(contentId, userId);
    const levelProgress = await getUserLevelProgressSummaries(contentId, userId);
    return levelProgress.map((entry) => ({
      level: entry.level,
      wordCount: entry.wordCount,
      status: entry.level <= progress.unlockedLevel ? 'open' : 'locked',
      learnedWords: entry.learnedWords,
      masteredWords: entry.masteredWords,
      reviewDueCount: entry.reviewDueCount,
      completed: entry.completed,
      wordCompleted: entry.wordCompleted,
      chunkCompleted: entry.chunkCompleted,
      sceneCompleted: entry.sceneCompleted,
    }));
  } catch {
    return [];
  }
}

export async function getVocabularyByLevel(contentId: string, level: number): Promise<VocabularySummary[]> {
  try {
    const items = await prisma.vocabularyItem.findMany({
      where: { contentId, level },
      orderBy: { rank: 'asc' },
      include: {
        choices: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    const mappedItems = items.map((item) => ({
      id: item.id,
      word: item.word,
      meaningKo: item.meaningKo,
      type: item.type,
      ipa: item.ipa ?? undefined,
      pronunciationKo: item.pronunciationKo ?? undefined,
      partOfSpeech: item.partOfSpeech ?? undefined,
      exampleEn: item.exampleEn ?? undefined,
      exampleKo: item.exampleKo ?? undefined,
      choices: item.choices.map((choice) => ({
        id: choice.id,
        choiceText: choice.choiceText,
        isCorrect: choice.isCorrect,
      })),
    }));

    return mappedItems;
  } catch {
    return [];
  }
}

export async function getReviewWords(contentId: string): Promise<Array<{ id: string; word: string; meaningKo: string }>> {
  try {
    const items = await prisma.vocabularyItem.findMany({
      where: { contentId },
      orderBy: [{ level: 'asc' }, { rank: 'asc' }],
      take: 9,
    });

    const reviewWords = items.map((item) => ({
      id: item.id,
      word: item.word,
      meaningKo: item.meaningKo,
    }));

    return reviewWords;
  } catch {
    return [];
  }
}

export type UserVocabularyRow = {
  id: string;
  word: string;
  meaningKo: string;
  ipa?: string;
  partOfSpeech?: string;
  type: string;
  wrongCount: number;
  correctCount: number;
  status: string;
  starred: boolean;
  lastStudiedAt?: Date | null;
  nextReviewAt?: Date | null;
};

export async function getUserVocabularyRows({
  userId,
  contentId,
  limit = 20,
  starredOnly = false,
}: {
  userId?: string;
  contentId?: string;
  limit?: number;
  starredOnly?: boolean;
}): Promise<UserVocabularyRow[]> {
  try {
    const user = userId ? { id: userId } : await getSessionUserFromCookies();
    if (!user) return [];

    const rows = await prisma.userVocabularyProgress.findMany({
      where: {
        userId: user.id,
        ...(contentId ? { contentId } : {}),
        ...(starredOnly ? { starred: true } : {}),
      },
      orderBy: [{ starred: 'desc' }, { wrongCount: 'desc' }, { updatedAt: 'desc' }],
      take: limit,
      include: {
        vocabularyItem: true,
      },
    });

    return rows.map((row) => ({
      id: row.vocabularyItem.id,
      word: row.vocabularyItem.word,
      meaningKo: row.vocabularyItem.meaningKo,
      ipa: row.vocabularyItem.ipa ?? undefined,
      partOfSpeech: row.vocabularyItem.partOfSpeech ?? undefined,
      type: row.vocabularyItem.type,
      wrongCount: row.wrongCount,
      correctCount: row.correctCount,
      status: row.status,
      lastStudiedAt: row.lastStudiedAt,
      nextReviewAt: row.nextReviewAt,
      starred: row.starred,
    }));
  } catch {
    return [];
  }
}

export async function getLatestQuizSession({
  userId,
  contentId,
  studyMode,
  level,
  completedOnly = false,
}: {
  userId?: string;
  contentId?: string;
  studyMode?: 'word' | 'chunk' | 'scene';
  level?: number;
  completedOnly?: boolean;
}) {
  try {
    const user = userId ? { id: userId } : await getSessionUserFromCookies();
    if (!user) return null;

    const session = await prisma.quizSession.findFirst({
      where: {
        userId: user.id,
        ...(contentId ? { contentId } : {}),
        ...(studyMode ? { studyMode } : {}),
        ...(typeof level === 'number' ? { level } : {}),
        ...(completedOnly ? { isCompleted: true } : {}),
      },
      orderBy: completedOnly ? { completedAt: 'desc' } : { startedAt: 'desc' },
      include: {
        content: true,
        answers: {
          orderBy: { answeredAt: 'asc' },
          include: {
            vocabularyItem: true,
          },
        },
      },
    });

    if (!session) return null;

    return {
      id: session.id,
      contentId: session.contentId,
      contentSlug: session.content.slug,
      contentTitle: session.content.title,
      studyMode: session.studyMode ?? undefined,
      level: session.level ?? 1,
      mode: session.mode,
      totalCount: session.totalCount,
      correctCount: session.correctCount,
      wrongCount: session.wrongCount,
      isCompleted: session.isCompleted,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
      averageResponseSeconds: session.answers.length
        ? Math.min(
            30,
            Math.max(
              0,
              Math.round(
                session.answers.reduce((sum, answer, index) => {
                  const previousTime =
                    index === 0 ? session.startedAt.getTime() : session.answers[index - 1]?.answeredAt.getTime() ?? session.startedAt.getTime();
                  return sum + Math.max(0, answer.answeredAt.getTime() - previousTime);
                }, 0) /
                  session.answers.length /
                  1000,
              ),
            ),
          )
        : 0,
      missedItems: session.answers
        .filter((answer) => !answer.isCorrect)
        .map((answer) => ({
          id: answer.vocabularyItem.id,
          word: answer.vocabularyItem.word,
          meaningKo: answer.vocabularyItem.meaningKo,
        }))
        .filter((item, index, items) => items.findIndex((candidate) => candidate.id === item.id) === index),
      allAnswers: session.answers.map((answer) => ({
        vocabularyItemId: answer.vocabularyItemId,
        selectedChoiceId: answer.selectedChoiceId,
        isCorrect: answer.isCorrect,
      })),
    };
  } catch {
    return null;
  }
}

export async function getQuizSessionStats({
  userId,
  contentId,
  days = 7,
}: {
  userId?: string;
  contentId?: string;
  days?: number;
}) {
  try {
    const user = userId ? { id: userId } : await getSessionUserFromCookies();
    if (!user) return [];

    const since = new Date();
    since.setDate(since.getDate() - Math.max(days - 1, 0));

    const sessions = await prisma.quizSession.findMany({
      where: {
        userId: user.id,
        ...(contentId ? { contentId } : {}),
        startedAt: { gte: since },
      },
      orderBy: { startedAt: 'asc' },
      select: {
        startedAt: true,
        correctCount: true,
        wrongCount: true,
        studyMode: true,
      },
    });

    return sessions;
  } catch {
    return [];
  }
}

export async function getVocabularyDetailById(wordId: string) {
  try {
    const item = await prisma.vocabularyItem.findUnique({
      where: { id: wordId },
      include: {
        content: true,
      },
    });

    if (!item) return null;

    return {
      id: item.id,
      word: item.word,
      ipa: item.ipa,
      pronunciationKo: item.pronunciationKo,
      meaningKo: item.meaningKo,
      nuanceKo: item.nuanceKo,
      partOfSpeech: item.partOfSpeech,
      exampleEn: item.exampleEn,
      exampleKo: item.exampleKo,
      level: item.level,
      contentSlug: item.content.slug,
      contentTitle: item.content.title,
    };
  } catch {
    return null;
  }
}
