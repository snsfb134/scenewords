import fs from 'node:fs/promises';
import path from 'node:path';
import {
  ContentType,
  ContentVisibility,
  LearningItemType,
  LearningMode,
  PrismaClient,
  ReviewStatus,
  VocabularyItemType,
} from '@prisma/client';
import {
  buildVocabularySeedRows,
  normalizeLearningDraft,
  type NormalizedDraft,
} from './learning-data-normalizer';
import { readReviewOverrides, type ReviewOverride } from '../lib/review-overrides';

type Visibility = 'public' | 'private' | 'demo' | 'archived';

type BaseItemDraft = {
  text: string;
  itemType: 'word' | 'chunk' | 'phrase' | 'phrasal_verb' | 'idiom' | 'pattern' | 'context_card' | 'context';
  meaningKo: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  originalLine?: string;
  sceneKo?: string;
  listeningPointKo?: string;
  relatedWords?: string[];
  relatedChunks?: string[];
  usageExamples?: string[];
  tags?: string[];
  importance?: number;
  listeningPriority?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
  supplementalEn?: string;
  supplementalKo?: string;
};

type LessonDraft = {
  lessonSlug: string;
  lessonTitle: string;
  sceneName?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility: Visibility;
  topic?: string;
  rawScript?: string;
  wordItems?: BaseItemDraft[];
  chunkItems?: BaseItemDraft[];
  patternItems?: BaseItemDraft[];
  contextCards?: BaseItemDraft[];
  recommendedGrouping?: Record<'word' | 'chunk' | 'pattern' | 'context', {
    strategy: 'flexible_sets' | 'single_set' | 'lesson_pack';
    recommendedGroupSize?: number;
    estimatedGroups?: number;
  }>;
};

type ImportTemplate = {
  courseSlug: string;
  courseTitle?: string;
  visibility: Visibility;
  lessons: LessonDraft[];
  schemaVersion?: number;
  normalizedAt?: string;
};

const prisma = new PrismaClient();

function toContentType(courseTitle?: string): ContentType {
  const lower = (courseTitle ?? '').toLowerCase();
  if (lower.includes('daily')) return ContentType.daily;
  if (lower.includes('interview')) return ContentType.interview;
  if (lower.includes('youtube')) return ContentType.youtube;
  if (lower.includes('movie') || lower.includes('intern')) return ContentType.movie;
  return ContentType.custom;
}

function toVisibility(value: Visibility): ContentVisibility {
  return value as ContentVisibility;
}

function toLearningMode(mode: 'word' | 'chunk' | 'pattern' | 'context'): LearningMode {
  return mode as LearningMode;
}

function toLearningItemType(itemType: BaseItemDraft['itemType']): LearningItemType {
  if (itemType === 'context_card' || itemType === 'context') return LearningItemType.context_card;
  return itemType as LearningItemType;
}

function toVocabularyItemType(itemType: BaseItemDraft['itemType']): VocabularyItemType {
  if (itemType === 'idiom') return VocabularyItemType.idiom;
  if (itemType === 'phrasal_verb') return VocabularyItemType.phrasal_verb;
  if (itemType === 'phrase') return VocabularyItemType.phrase;
  return VocabularyItemType.word;
}

function chunkIntoGroups<T>(items: T[], size: number): T[][] {
  const groupSize = Math.max(1, size);
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += groupSize) {
    groups.push(items.slice(index, index + groupSize));
  }
  return groups;
}

function normalizeLessonItems(lesson: LessonDraft) {
  return {
    word: lesson.wordItems ?? [],
    chunk: lesson.chunkItems ?? [],
    pattern: lesson.patternItems ?? [],
    context: lesson.contextCards ?? [],
  };
}

async function importLesson(contentId: string, lesson: LessonDraft, orderIndex: number, overrides = new Map<string, ReviewOverride>()) {
  const lessonRecord = await prisma.lesson.upsert({
    where: {
      contentId_slug: {
        contentId,
        slug: lesson.lessonSlug,
      },
    },
    update: {
      title: lesson.lessonTitle,
      sceneName: lesson.sceneName,
      sourceType: lesson.sourceType,
      sourceUrl: lesson.sourceUrl,
      visibility: toVisibility(lesson.visibility),
      topic: lesson.topic,
      rawScript: lesson.rawScript,
      orderIndex,
    },
    create: {
      contentId,
      slug: lesson.lessonSlug,
      title: lesson.lessonTitle,
      sceneName: lesson.sceneName,
      sourceType: lesson.sourceType,
      sourceUrl: lesson.sourceUrl,
      visibility: toVisibility(lesson.visibility),
      topic: lesson.topic,
      rawScript: lesson.rawScript,
      orderIndex,
    },
  });

  await prisma.learningItem.deleteMany({ where: { lessonId: lessonRecord.id } });
  await prisma.learningGroup.deleteMany({ where: { lessonId: lessonRecord.id } });
  await prisma.vocabularyItem.deleteMany({ where: { contentId, sourcePage: orderIndex } });

  const itemsByMode = normalizeLessonItems(lesson);
  const createdItems = new Map<string, { id: string; mode: string; text: string }>();
  const pendingLinks: Array<{ sourceKey: string; relatedTexts: string[] }> = [];

  for (const mode of Object.keys(itemsByMode) as Array<'word' | 'chunk' | 'pattern' | 'context'>) {
    const items = itemsByMode[mode];
    const grouping = lesson.recommendedGrouping?.[mode];
    const recommendedGroupSize =
      grouping?.recommendedGroupSize ?? (mode === 'pattern' ? 4 : mode === 'context' ? items.length || 1 : 10);
    const groupType =
      grouping?.strategy === 'lesson_pack'
        ? 'lesson_pack'
        : grouping?.strategy === 'single_set'
          ? 'single_set'
          : 'flexible_sets';

    const batches = chunkIntoGroups(items, recommendedGroupSize);

    for (let index = 0; index < batches.length; index += 1) {
      const batch = batches[index];
      const group = await prisma.learningGroup.create({
        data: {
          contentId,
          lessonId: lessonRecord.id,
          mode: toLearningMode(mode),
          groupIndex: index + 1,
          displayName:
            mode === 'word'
              ? `Word Set ${index + 1}`
              : mode === 'chunk'
                ? `Chunk Set ${index + 1}`
                : mode === 'pattern'
                  ? `Pattern Set ${index + 1}`
                  : `Context Pack ${index + 1}`,
          groupType,
          itemCount: batch.length,
          recommendedItemCount: recommendedGroupSize,
        },
      });

      for (let itemIndex = 0; itemIndex < batch.length; itemIndex += 1) {
        const item = batch[itemIndex];
        const sourceKey = `${lesson.lessonSlug}:${mode}:${index * recommendedGroupSize + itemIndex + 1}`;
        const override = overrides.get(sourceKey);
        const createdItem = await prisma.learningItem.create({
          data: {
            contentId,
            lessonId: lessonRecord.id,
            groupId: group.id,
            mode: toLearningMode(mode),
            level: orderIndex,
            rank: itemIndex + 1,
            sourceKey,
            text: item.text,
            lemma: item.text,
            itemType: toLearningItemType(item.itemType),
            meaningKo: item.meaningKo,
            contextMeaningKo: item.contextMeaningKo,
            nuanceKo: item.nuanceKo,
            exampleEn: item.exampleEn,
            exampleKo: item.exampleKo,
            originalLine: item.originalLine,
            sceneKo: item.sceneKo,
            listeningPointKo: item.listeningPointKo,
            difficulty: item.importance,
            importance: item.importance,
            listeningPriority: item.listeningPriority,
            sceneUnderstandingPriority: item.sceneUnderstandingPriority,
            speakingUsefulness: item.speakingUsefulness,
            tags: JSON.stringify(item.tags ?? []),
            sourceSpan: item.originalLine ? `${lesson.lessonSlug}:${mode}` : null,
            supplementalEn: item.supplementalEn,
            supplementalKo: item.supplementalKo,
            qaStatus: (override?.status ?? 'pending') as ReviewStatus,
            reviewReason: override?.reason,
            reviewedById: override?.reviewerId,
            reviewedAt: override?.reviewedAt ? new Date(override.reviewedAt) : undefined,
            reviewVersion: override?.reviewVersion ?? 'intern-quality-v1',
          },
        });
        createdItems.set(sourceKey, { id: createdItem.id, mode, text: item.text });
        pendingLinks.push({ sourceKey, relatedTexts: [...(item.relatedWords ?? []), ...(item.relatedChunks ?? [])] });
      }
    }
  }

  for (const link of pendingLinks) {
    const source = createdItems.get(link.sourceKey);
    if (!source || link.relatedTexts.length === 0) continue;
    const targets = Array.from(createdItems.values()).filter((candidate) =>
      link.relatedTexts.some((text) => candidate.text.trim().toLowerCase() === text.trim().toLowerCase()),
    );
    if (targets.length > 0) {
      await prisma.learningItemLink.createMany({
        data: targets.map((target) => ({ sourceItemId: source.id, targetItemId: target.id, relationType: 'related' })),
      });
    }
  }

  return createdItems;
}

async function importVocabulary(contentId: string, draft: NormalizedDraft) {
  const { lessonPlan, rows } = buildVocabularySeedRows(draft);

  for (const row of rows) {
    const learningItem = await prisma.learningItem.findUnique({
      where: { contentId_sourceKey: { contentId, sourceKey: row.sourceKey } },
      select: { id: true },
    });
    const created = await prisma.vocabularyItem.create({
      data: {
        contentId,
        learningItemId: learningItem?.id,
        level: row.level,
        rank: row.rank,
        word: row.word,
        lemma: row.lemma,
        type: toVocabularyItemType('word'),
        meaningKo: row.meaningKo,
        nuanceKo: row.nuanceKo,
        exampleEn: row.exampleEn,
        exampleKo: row.exampleKo,
        difficulty: row.difficulty,
        tags: row.tags,
        sourcePage: row.sourcePage,
        sourceLine: row.sourceLine,
      },
    });

    for (const choice of row.choices) {
      await prisma.vocabularyChoice.create({
        data: {
          vocabularyItemId: created.id,
          choiceText: choice.choiceText,
          isCorrect: choice.isCorrect,
        },
      });
    }
  }

  return lessonPlan.length;
}

async function main() {
  const normalizedPath = path.join(process.cwd(), 'data', 'intern-extraction-normalized.json');
  const draftPath = path.join(process.cwd(), 'data', 'intern-extraction-draft.json');
  const templatePath = path.join(process.cwd(), 'data', 'extraction-template.json');
  const args = process.argv.slice(2);
  const explicitPath = args.find((arg) => !arg.startsWith('--'));
  let filePath = explicitPath;

  if (!filePath) {
    if (await fileExists(normalizedPath)) {
      filePath = normalizedPath;
    } else if (await fileExists(draftPath)) {
      filePath = draftPath;
    } else {
      filePath = templatePath;
    }
  }

  const isDryRun = args.includes('--dry-run') || !process.env.DATABASE_URL;
  const raw = await fs.readFile(filePath, 'utf8');
  const data = JSON.parse(raw) as ImportTemplate;
  const normalized = normalizeLearningDraft(data);
  const reviewOverrides = new Map<string, ReviewOverride>();
  if (normalized.courseSlug === 'intern') {
    const overrides = await readReviewOverrides();
    const bySourceKey = new Map(overrides.overrides.map((entry) => [entry.sourceKey, entry]));
    for (const entry of overrides.overrides) reviewOverrides.set(entry.sourceKey, entry);
    for (const lesson of normalized.lessons) {
      for (const [mode, items] of Object.entries(normalizeLessonItems(lesson)) as Array<[keyof ReturnType<typeof normalizeLessonItems>, BaseItemDraft[]]>) {
        items.forEach((item, index) => {
          const override = bySourceKey.get(`${lesson.lessonSlug}:${mode}:${index + 1}`);
          if (!override) return;
          Object.assign(item, override.patch);
        });
      }
    }
  }

  if (!normalized.courseSlug) {
    throw new Error('courseSlug is required');
  }

  if (!Array.isArray(normalized.lessons) || normalized.lessons.length === 0) {
    throw new Error('lessons must contain at least one lesson');
  }

  if (isDryRun) {
    const summary = normalized.lessons.map((lesson) => ({
      lessonSlug: lesson.lessonSlug,
      wordItems: lesson.wordItems?.length ?? 0,
      chunkItems: lesson.chunkItems?.length ?? 0,
      patternItems: lesson.patternItems?.length ?? 0,
      contextCards: lesson.contextCards?.length ?? 0,
    }));

    console.log(`Dry run for ${normalized.courseSlug}`);
    console.log(JSON.stringify(summary, null, 2));
    return;
  }

  const vocabularyPlan = buildVocabularySeedRows(normalized).lessonPlan;
  const totalStudyItems = normalized.lessons.reduce(
    (total, lesson) =>
      total +
      (lesson.wordItems?.length ?? 0) +
      (lesson.chunkItems?.length ?? 0) +
      (lesson.patternItems?.length ?? 0) +
      (lesson.contextCards?.length ?? 0),
    0,
  );

  const content = await prisma.content.upsert({
    where: { slug: normalized.courseSlug },
    update: {
      title: normalized.courseTitle ?? normalized.courseSlug,
      type: toContentType(normalized.courseTitle),
      visibility: toVisibility(normalized.visibility),
      description: `${normalized.courseTitle ?? normalized.courseSlug} normalized import`,
      totalWords: totalStudyItems,
      totalLevels: vocabularyPlan.length,
      wordsPerLevel: 10,
    },
    create: {
      slug: normalized.courseSlug,
      title: normalized.courseTitle ?? normalized.courseSlug,
      type: toContentType(normalized.courseTitle),
      visibility: toVisibility(normalized.visibility),
      description: `${normalized.courseTitle ?? normalized.courseSlug} normalized import`,
      totalWords: totalStudyItems,
      totalLevels: vocabularyPlan.length,
      wordsPerLevel: 10,
    },
  });

  for (let index = 0; index < normalized.lessons.length; index += 1) {
    await importLesson(content.id, normalized.lessons[index], index + 1, reviewOverrides);
  }

  await importVocabulary(content.id, normalized);

  console.log(`Imported course ${normalized.courseSlug}`);
  console.log(`Lessons: ${normalized.lessons.length}`);
  console.log(`Levels: ${vocabularyPlan.length}`);
}

async function fileExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
