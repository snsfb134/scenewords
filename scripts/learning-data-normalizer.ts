type Visibility = 'public' | 'private' | 'demo' | 'archived';
type Mode = 'word' | 'chunk' | 'pattern' | 'context';

type RecommendedGrouping = {
  strategy: 'flexible_sets' | 'single_set' | 'lesson_pack';
  recommendedGroupSize?: number;
  estimatedGroups?: number;
};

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
  recommendedGrouping?: Record<Mode, RecommendedGrouping>;
};

type ImportTemplate = {
  courseSlug: string;
  courseTitle?: string;
  visibility: Visibility;
  lessons: LessonDraft[];
};

type NormalizedItem = BaseItemDraft;
type NormalizedLesson = LessonDraft & {
  recommendedGrouping: Record<Mode, RecommendedGrouping>;
};

export type NormalizedDraft = ImportTemplate & {
  schemaVersion: number;
  normalizedAt: string;
  lessons: NormalizedLesson[];
};

export type LevelPlan = {
  level: number;
  lessonSlug: string;
  lessonTitle: string;
  items: NormalizedItem[];
};

function trimText(value: string | undefined) {
  if (typeof value !== 'string') return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function normalizeTags(tags?: string[]) {
  if (!Array.isArray(tags)) return [];

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const tag of tags) {
    const trimmed = trimText(tag);
    if (!trimmed) continue;
    const normalizedTag = trimmed.toLowerCase();
    if (seen.has(normalizedTag)) continue;
    seen.add(normalizedTag);
    normalized.push(normalizedTag);
  }

  return normalized;
}

function normalizeItem(item: BaseItemDraft): NormalizedItem {
  return {
    ...item,
    text: item.text.trim(),
    meaningKo: item.meaningKo.trim(),
    contextMeaningKo: trimText(item.contextMeaningKo),
    nuanceKo: trimText(item.nuanceKo),
    exampleEn: trimText(item.exampleEn),
    exampleKo: trimText(item.exampleKo),
    originalLine: trimText(item.originalLine),
    sceneKo: trimText(item.sceneKo),
    supplementalEn: trimText(item.supplementalEn),
    supplementalKo: trimText(item.supplementalKo),
    listeningPointKo: trimText(item.listeningPointKo),
    relatedWords: normalizeStringArray(item.relatedWords),
    relatedChunks: normalizeStringArray(item.relatedChunks),
    usageExamples: normalizeStringArray(item.usageExamples),
    tags: normalizeTags(item.tags),
    importance: normalizeNumber(item.importance),
    listeningPriority: normalizeNumber(item.listeningPriority),
    speakingUsefulness: normalizeNumber(item.speakingUsefulness),
    sceneUnderstandingPriority: normalizeNumber(item.sceneUnderstandingPriority),
  };
}

function normalizeStringArray(values?: string[]) {
  if (!Array.isArray(values)) return [];

  const seen = new Set<string>();
  const normalized: string[] = [];

  for (const value of values) {
    const trimmed = trimText(value);
    if (!trimmed) continue;
    if (seen.has(trimmed)) continue;
    seen.add(trimmed);
    normalized.push(trimmed);
  }

  return normalized;
}

function normalizeNumber(value: number | undefined) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function normalizeGrouping(grouping?: RecommendedGrouping): RecommendedGrouping {
  if (!grouping) {
    return { strategy: 'flexible_sets' };
  }

  return {
    strategy: grouping.strategy,
    ...(typeof grouping.recommendedGroupSize === 'number' ? { recommendedGroupSize: grouping.recommendedGroupSize } : {}),
    ...(typeof grouping.estimatedGroups === 'number' ? { estimatedGroups: grouping.estimatedGroups } : {}),
  };
}

function normalizeLesson(lesson: LessonDraft): NormalizedLesson {
  return {
    ...lesson,
    lessonSlug: lesson.lessonSlug.trim(),
    lessonTitle: lesson.lessonTitle.trim(),
    sceneName: normalizeSceneName(lesson),
    sourceType: trimText(lesson.sourceType),
    sourceUrl: trimText(lesson.sourceUrl),
    topic: trimText(lesson.topic),
    rawScript: trimText(lesson.rawScript),
    wordItems: (lesson.wordItems ?? []).map(normalizeItem),
    chunkItems: (lesson.chunkItems ?? []).map(normalizeItem),
    patternItems: (lesson.patternItems ?? []).map(normalizeItem),
    contextCards: (lesson.contextCards ?? []).map(normalizeItem),
    recommendedGrouping: {
      word: normalizeGrouping(lesson.recommendedGrouping?.word),
      chunk: normalizeGrouping(lesson.recommendedGrouping?.chunk),
      pattern: normalizeGrouping(lesson.recommendedGrouping?.pattern),
      context: normalizeGrouping(lesson.recommendedGrouping?.context),
    },
  };
}

function normalizeSceneName(lesson: LessonDraft) {
  const explicit = trimText(lesson.sceneName);
  if (explicit) return explicit;

  const title = trimText(lesson.lessonTitle);
  const rawScript = trimText(lesson.rawScript);
  const topic = trimText(lesson.topic);
  const sourceType = trimText(lesson.sourceType);

  const fromTitle = title ? titleToSceneName(title) : undefined;
  if (fromTitle) return fromTitle;

  const fromRawScript = rawScript ? rawScriptToSceneName(rawScript) : undefined;
  if (fromRawScript) return fromRawScript;

  const fromTopic = topic ? topicToSceneName(topic) : undefined;
  if (fromTopic) return fromTopic;

  if (sourceType) {
    return `${sourceType.replace(/_/g, ' ')} scene`;
  }

  return 'untitled scene';
}

function titleToSceneName(value: string) {
  const normalized = value
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return undefined;

  if (/^(opening|intro|introduction|opening scene)$/i.test(normalized)) {
    return 'Opening scene';
  }

  return normalized
    .split(' ')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function topicToSceneName(value: string) {
  const parts = value
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  if (parts.length === 0) return undefined;

  const primary = parts.slice(0, 2).join(' and ');
  const sanitized = primary.replace(/\s+/g, ' ');
  return sanitized.charAt(0).toUpperCase() + sanitized.slice(1);
}

function rawScriptToSceneName(value: string) {
  const lines = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  const candidate =
    lines.find((line) => line.length > 20 && !/^[-=*_]+$/.test(line)) ??
    value
      .split(/[.!?]/)
      .map((part) => part.trim())
      .find((part) => part.length > 20);

  if (!candidate) return undefined;

  const cleaned = candidate
    .replace(/^[A-Z][A-Z0-9\s'.-]{2,}:?\s*/, '')
    .replace(/^["'“”]+|["'“”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return undefined;

  const words = cleaned.split(' ').slice(0, 8);
  const titleCased = words
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');

  return titleCased.length > 0 ? titleCased : undefined;
}

export function normalizeLearningDraft(data: ImportTemplate): NormalizedDraft {
  return {
    ...data,
    courseSlug: data.courseSlug.trim(),
    courseTitle: trimText(data.courseTitle),
    visibility: data.visibility,
    schemaVersion: 1,
    normalizedAt: new Date().toISOString(),
    lessons: data.lessons.map(normalizeLesson),
  };
}

function chunkIntoGroups<T>(items: T[], size: number): T[][] {
  const groupSize = Math.max(1, size);
  const groups: T[][] = [];
  for (let index = 0; index < items.length; index += groupSize) {
    groups.push(items.slice(index, index + groupSize));
  }
  return groups;
}

function buildMeaningPool(lessons: Array<{ wordItems?: Array<{ meaningKo: string }> }>) {
  const values = new Set<string>();
  for (const lesson of lessons) {
    for (const item of lesson.wordItems ?? []) {
      const meaning = item.meaningKo.trim();
      if (meaning.length > 0 && !isPlaceholderMeaning(meaning)) {
        values.add(meaning);
      }
    }
  }

  return Array.from(values);
}

function isPlaceholderMeaning(value: string) {
  const normalized = value.trim();
  if (!normalized) return true;
  return (
    /^문맥상 '.*'의 의미$/i.test(normalized) ||
    /^문맥상 .*의 의미$/i.test(normalized) ||
    /^placeholder/i.test(normalized) ||
    /^dummy/i.test(normalized) ||
    normalized === '번역' ||
    normalized === '의미'
  );
}

function buildChoices(
  correctMeaning: string,
  pool: string[],
  seed: number,
  usage: Map<string, number>,
) {
  const normalizedCorrect = correctMeaning.trim();
  const normalizedPool = pool.filter((meaning) => meaning !== normalizedCorrect);
  const rankedPool = normalizedPool
    .map((meaning) => ({
      meaning,
      usageCount: usage.get(meaning) ?? 0,
      tieBreaker: Math.abs(hashMeaning(`${normalizedCorrect}:${seed}:${meaning}`)),
    }))
    .sort((left, right) => {
      if (left.usageCount !== right.usageCount) {
        return left.usageCount - right.usageCount;
      }

      return left.tieBreaker - right.tieBreaker;
    });

  const distractors: string[] = [];

  for (const candidate of rankedPool) {
    if (distractors.length >= 3) {
      break;
    }

    distractors.push(candidate.meaning);
    usage.set(candidate.meaning, candidate.usageCount + 1);
  }

  while (distractors.length < 3) {
    const fallbackMeaning = `비슷한 의미 ${distractors.length + 1}`;
    distractors.push(fallbackMeaning);
    usage.set(fallbackMeaning, (usage.get(fallbackMeaning) ?? 0) + 1);
  }

  const choices = [...distractors.slice(0, 3), normalizedCorrect];
  const correctIndex = seed % 4;
  const ordered: Array<{ choiceText: string; isCorrect: boolean }> = [];

  for (let index = 0; index < 4; index += 1) {
    const choiceText = index === correctIndex ? normalizedCorrect : choices[index < correctIndex ? index : index - 1];
    ordered.push({
      choiceText,
      isCorrect: index === correctIndex,
    });
  }

  return ordered;
}

function hashMeaning(value: string) {
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) | 0;
  }
  return hash;
}

export function buildLessonLevelPlan(lessons: NormalizedLesson[]) {
  const plan: LevelPlan[] = [];
  let currentLevel = 1;

  for (const lesson of lessons) {
    const groupSize = lesson.recommendedGrouping.word.recommendedGroupSize ?? 10;
    const groups = chunkIntoGroups(lesson.wordItems ?? [], groupSize);

    for (const items of groups) {
      plan.push({
        level: currentLevel,
        lessonSlug: lesson.lessonSlug,
        lessonTitle: lesson.lessonTitle,
        items,
      });
      currentLevel += 1;
    }
  }

  return plan;
}

export function buildVocabularySeedRows(draft: NormalizedDraft) {
  const lessonPlan = buildLessonLevelPlan(draft.lessons);
  const distractorUsage = new Map<string, number>();
  const rows: Array<{
    level: number;
    rank: number;
    word: string;
    lemma: string;
    meaningKo: string;
    nuanceKo?: string;
    exampleEn?: string;
    exampleKo?: string;
    difficulty?: number;
    tags: string;
    sourcePage?: number;
    sourceLine?: string;
    sourceKey: string;
    choices: Array<{ choiceText: string; isCorrect: boolean }>;
  }> = [];

  const flattenedWords = draft.lessons.flatMap((lesson, lessonIndex) =>
    (lesson.wordItems ?? []).map((item, itemIndex) => ({
      lesson,
      lessonIndex,
      item,
      itemIndex,
    })),
  );

  const levelCount = Math.max(1, lessonPlan.length);
  const baseSize = Math.floor(flattenedWords.length / levelCount);
  const remainder = flattenedWords.length % levelCount;
  const levelSizes = Array.from({ length: levelCount }, (_, index) => baseSize + (index < remainder ? 1 : 0));
  const overallPool = buildMeaningPool(draft.lessons);

  let cursor = 0;
  for (let levelIndex = 0; levelIndex < levelSizes.length; levelIndex += 1) {
    const levelNumber = levelIndex + 1;
    const levelSize = levelSizes[levelIndex];
    const slice = flattenedWords.slice(cursor, cursor + levelSize);
    cursor += levelSize;

    for (let rankIndex = 0; rankIndex < slice.length; rankIndex += 1) {
      const { lesson, lessonIndex, item, itemIndex } = slice[rankIndex];
      const lessonPool = buildMeaningPool([{ wordItems: lesson.wordItems }]);
      const pool = lessonPool.length > 0 ? lessonPool : overallPool;

      rows.push({
        level: levelNumber,
        rank: rankIndex + 1,
        word: item.text,
        lemma: item.text,
        meaningKo: item.meaningKo,
        nuanceKo: item.nuanceKo,
        exampleEn: item.exampleEn,
        exampleKo: item.exampleKo,
        difficulty: item.importance,
        tags: JSON.stringify(item.tags ?? []),
        sourcePage: lessonIndex + 1,
        sourceLine: item.originalLine ?? item.text,
        sourceKey: `${lesson.lessonSlug}:word:${itemIndex + 1}`,
        choices: buildChoices(item.meaningKo, pool, rankIndex + levelNumber, distractorUsage),
      });
    }
  }

  return { lessonPlan, rows };
}
