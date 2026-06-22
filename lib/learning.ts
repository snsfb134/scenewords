import { prisma } from '@/lib/db';
import type {
  LessonSummary,
  LearningGroupSummary,
  LearningItemSummary,
  LearningMode,
} from '@/lib/types';

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((entry): entry is string => typeof entry === 'string');
  }

  if (typeof value === 'string' && value.length > 0) {
    try {
      const parsed = JSON.parse(value) as unknown;
      return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === 'string') : [];
    } catch {
      return [];
    }
  }

  return [];
}

export async function getLessonsByContentSlug(contentSlug: string): Promise<LessonSummary[]> {
  try {
    const content = await prisma.content.findUnique({
      where: { slug: contentSlug },
      include: {
        lessons: {
          orderBy: { orderIndex: 'asc' },
          include: {
            items: {
              select: { mode: true },
            },
          },
        },
      },
    });

    if (!content) return [];

    const lessons: LessonSummary[] = content.lessons.map((lesson) => {
      const counts: Record<LearningMode, number> = {
        word: 0,
        chunk: 0,
        pattern: 0,
        context: 0,
        review: 0,
      };

      for (const item of lesson.items) {
        counts[item.mode] += 1;
      }

      return {
        id: lesson.id,
        slug: lesson.slug,
        title: lesson.title,
        sceneName: lesson.sceneName ?? undefined,
        rawScript: lesson.rawScript ?? undefined,
        orderIndex: lesson.orderIndex,
        visibility: lesson.visibility,
        counts,
        ...(lesson.topic ? { topic: lesson.topic } : {}),
        ...(lesson.sourceType ? { sourceType: lesson.sourceType } : {}),
      };
    });

    return lessons;
  } catch {
    return [];
  }
}

export async function getLessonBySlug(contentSlug: string, lessonSlug: string): Promise<LessonSummary | null> {
  try {
    const lesson = await prisma.lesson.findFirst({
      where: {
        slug: lessonSlug,
        content: { slug: contentSlug },
      },
      include: {
        items: {
          select: { mode: true },
        },
      },
    });

    if (!lesson) return null;

    const counts: Record<LearningMode, number> = {
      word: 0,
      chunk: 0,
      pattern: 0,
      context: 0,
      review: 0,
    };

    for (const item of lesson.items) {
      counts[item.mode] += 1;
    }

    return {
      id: lesson.id,
      slug: lesson.slug,
      title: lesson.title,
      sceneName: lesson.sceneName ?? undefined,
      rawScript: lesson.rawScript ?? undefined,
      orderIndex: lesson.orderIndex,
      visibility: lesson.visibility,
      counts,
      ...(lesson.topic ? { topic: lesson.topic } : {}),
      ...(lesson.sourceType ? { sourceType: lesson.sourceType } : {}),
    };
  } catch {
    return null;
  }
}

export async function getLearningGroupsByLessonId(lessonId: string): Promise<LearningGroupSummary[]> {
  try {
    const groups = await prisma.learningGroup.findMany({
      where: { lessonId },
      orderBy: [{ mode: 'asc' }, { groupIndex: 'asc' }],
    });

    return groups.map((group) => ({
      id: group.id,
      mode: group.mode,
      groupIndex: group.groupIndex,
      displayName: group.displayName,
      groupType: group.groupType,
      itemCount: group.itemCount,
      recommendedItemCount: group.recommendedItemCount ?? undefined,
    }));
  } catch {
    return [];
  }
}

export async function getLearningItemsByLessonId(
  lessonId: string,
  mode?: LearningMode,
): Promise<LearningItemSummary[]> {
  try {
    const items = await prisma.learningItem.findMany({
      where: {
        lessonId,
        ...(mode ? { mode } : {}),
      },
      orderBy: [{ mode: 'asc' }, { level: 'asc' }, { rank: 'asc' }],
    });

    return items.map((item) => ({
      id: item.id,
      mode: item.mode,
      itemType: item.itemType,
      text: item.text,
      meaningKo: item.meaningKo,
      contextMeaningKo: item.contextMeaningKo ?? undefined,
      nuanceKo: item.nuanceKo ?? undefined,
      exampleEn: item.exampleEn ?? undefined,
      exampleKo: item.exampleKo ?? undefined,
      originalLine: item.originalLine ?? undefined,
      sceneKo: item.sceneKo ?? undefined,
      listeningPointKo: item.listeningPointKo ?? undefined,
      difficulty: item.difficulty ?? undefined,
      importance: item.importance ?? undefined,
      listeningPriority: item.listeningPriority ?? undefined,
      speakingUsefulness: item.speakingUsefulness ?? undefined,
      sceneUnderstandingPriority: item.sceneUnderstandingPriority ?? undefined,
      tags: toStringArray(item.tags),
    }));
  } catch {
    return [];
  }
}

export async function getLearningSnapshotByContentSlug(contentSlug: string) {
  const content = await getContentSafe(contentSlug);
  const lessons = await getLessonsByContentSlug(contentSlug);

  return { content, lessons };
}

async function getContentSafe(contentSlug: string) {
  try {
    const content = await prisma.content.findUnique({ where: { slug: contentSlug } });
    return content;
  } catch {
    return null;
  }
}
