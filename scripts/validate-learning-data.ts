import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

type LessonDraft = {
  lessonSlug: string;
  lessonTitle: string;
  sceneName?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility: 'public' | 'private' | 'demo' | 'archived';
  topic?: string;
  rawScript?: string;
  wordItems?: DraftItem[];
  chunkItems?: DraftItem[];
  patternItems?: DraftItem[];
  contextCards?: DraftItem[];
  recommendedGrouping?: Partial<Record<'word' | 'chunk' | 'pattern' | 'context', { recommendedGroupSize?: number }>>;
};

type DraftItem = {
  text: string;
  itemType: string;
  meaningKo: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  originalLine?: string;
  sceneKo?: string;
  listeningPointKo?: string;
  tags?: string[];
  importance?: number;
  listeningPriority?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
};

type DraftData = {
  courseSlug: string;
  courseTitle?: string;
  visibility: 'public' | 'private' | 'demo' | 'archived';
  lessons: LessonDraft[];
};

const placeholderPatterns = [
  /^word-\d+$/i,
  /^meaning \d+$/i,
  /^의미 \d+$/i,
  /^정답 \d+$/i,
  /^오답 \d+/i,
  /^example sentence for word \d+\.?$/i,
  /^뉘앙스 \d+$/i,
  /^line \d+$/i,
  /^dummy data$/i,
];

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPlaceholder(value: string | undefined) {
  if (!value) return false;
  return placeholderPatterns.some((pattern) => pattern.test(value.trim()));
}

function collectItems(lesson: LessonDraft) {
  return {
    word: lesson.wordItems ?? [],
    chunk: lesson.chunkItems ?? [],
    pattern: lesson.patternItems ?? [],
    context: lesson.contextCards ?? [],
  };
}

async function main() {
  const root = process.cwd();
  const normalizedPath = path.join(root, 'data', 'intern-extraction-normalized.json');
  const draftPath = path.join(root, 'data', 'intern-extraction-draft.json');
  const rawPath = path.join(root, 'data', 'raw', 'intern-script-decoded.txt');
  const explicitPath = process.argv.slice(2).find((arg) => !arg.startsWith('--'));

  const normalizedExists = await fileExists(normalizedPath);
  const [draftText, rawText] = await Promise.all([
    explicitPath
      ? fs.readFile(path.resolve(root, explicitPath), 'utf8')
      : normalizedExists
        ? fs.readFile(normalizedPath, 'utf8')
        : fs.readFile(draftPath, 'utf8'),
    fs.readFile(rawPath, 'utf8'),
  ]);

  const draft = JSON.parse(draftText) as DraftData;

  assert.ok(draft.courseSlug, 'courseSlug is required');
  assert.ok(Array.isArray(draft.lessons) && draft.lessons.length > 0, 'lessons must not be empty');

  const rawCorpus = normalize(rawText);

  const errors: string[] = [];
  const warnings: string[] = [];
  const stats = {
    lessons: draft.lessons.length,
    wordItems: 0,
    chunkItems: 0,
    patternItems: 0,
    contextCards: 0,
    matchedItems: 0,
    unmatchedItems: 0,
    placeholderHits: 0,
  };

  for (const lesson of draft.lessons) {
    const items = collectItems(lesson);
    const counts = {
      word: items.word.length,
      chunk: items.chunk.length,
      pattern: items.pattern.length,
      context: items.context.length,
    };

    if (!lesson.lessonSlug) errors.push(`lesson "${lesson.lessonTitle}" is missing lessonSlug`);
    if (!lesson.lessonTitle) errors.push(`lesson "${lesson.lessonSlug}" is missing lessonTitle`);
    if (!lesson.sceneName) warnings.push(`lesson "${lesson.lessonSlug}" has no sceneName`);
    if (!lesson.sourceType) warnings.push(`lesson "${lesson.lessonSlug}" has no sourceType`);
    if (!lesson.topic) warnings.push(`lesson "${lesson.lessonSlug}" has no topic`);
    if (!lesson.rawScript) warnings.push(`lesson "${lesson.lessonSlug}" has no rawScript`);
    if (!lesson.recommendedGrouping?.word) warnings.push(`lesson "${lesson.lessonSlug}" has no recommendedGrouping.word`);
    if (!lesson.recommendedGrouping?.chunk) warnings.push(`lesson "${lesson.lessonSlug}" has no recommendedGrouping.chunk`);
    if (!lesson.recommendedGrouping?.pattern) warnings.push(`lesson "${lesson.lessonSlug}" has no recommendedGrouping.pattern`);
    if (!lesson.recommendedGrouping?.context) warnings.push(`lesson "${lesson.lessonSlug}" has no recommendedGrouping.context`);
    if (
      typeof lesson.recommendedGrouping?.word?.recommendedGroupSize === 'number' &&
      lesson.recommendedGrouping.word.recommendedGroupSize > 20
    ) {
      warnings.push(`lesson "${lesson.lessonSlug}" has word group size over 20`);
    }

    if (counts.word === 0) errors.push(`lesson "${lesson.lessonSlug}" has no word items`);
    if (counts.chunk === 0) errors.push(`lesson "${lesson.lessonSlug}" has no chunk items`);
    if (counts.pattern === 0) errors.push(`lesson "${lesson.lessonSlug}" has no pattern items`);
    if (counts.context === 0) errors.push(`lesson "${lesson.lessonSlug}" has no context cards`);

    stats.wordItems += counts.word;
    stats.chunkItems += counts.chunk;
    stats.patternItems += counts.pattern;
    stats.contextCards += counts.context;

    for (const [mode, modeItems] of Object.entries(items) as Array<[keyof typeof items, DraftItem[]]>) {
      for (const item of modeItems) {
        const marker = `${lesson.lessonSlug}:${mode}:${item.text}`;
        if (isPlaceholder(item.text) || isPlaceholder(item.meaningKo) || isPlaceholder(item.nuanceKo) || isPlaceholder(item.exampleEn)) {
          warnings.push(`placeholder-like value in ${marker}`);
          stats.placeholderHits += 1;
        }

        const searchTerms = [
          item.text,
          item.contextMeaningKo,
          item.nuanceKo,
          item.exampleEn,
          item.exampleKo,
          item.originalLine,
          item.sceneKo,
          item.listeningPointKo,
        ]
          .filter((value): value is string => Boolean(value))
          .map(normalize);

        const matched = searchTerms.some((term) => term.length > 0 && rawCorpus.includes(term));
        if (matched) {
          stats.matchedItems += 1;
        } else {
          stats.unmatchedItems += 1;
          warnings.push(`raw script match not found for ${marker}`);
        }
      }
    }
  }

  const summary = [
    `lessons=${stats.lessons}`,
    `word=${stats.wordItems}`,
    `chunk=${stats.chunkItems}`,
    `pattern=${stats.patternItems}`,
    `context=${stats.contextCards}`,
    `matched=${stats.matchedItems}`,
    `unmatched=${stats.unmatchedItems}`,
    `placeholderHits=${stats.placeholderHits}`,
  ].join(', ');

  console.log(`[data-validate] ${summary}`);

  if (warnings.length > 0) {
    console.log('[data-validate] warnings:');
    for (const warning of warnings) {
      console.log(`- ${warning}`);
    }
  }

  if (errors.length > 0) {
    console.error('[data-validate] errors:');
    for (const error of errors) {
      console.error(`- ${error}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log('[data-validate] passed');
}

main().catch((error) => {
  console.error('[data-validate] failed');
  console.error(error);
  process.exitCode = 1;
});

async function fileExists(filePath: string) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}
