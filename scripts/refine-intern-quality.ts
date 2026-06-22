import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeLearningDraft } from './learning-data-normalizer';
import { buildPromptSentenceSource } from '@/lib/script-window';

type Item = {
  text: string;
  itemType: string;
  meaningKo?: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  originalLine?: string;
  sceneKo?: string;
  listeningPointKo?: string;
  tags?: string[];
  importance?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
  relatedWords?: string[];
  relatedChunks?: string[];
  usageExamples?: string[];
};

type Lesson = {
  lessonSlug: string;
  lessonTitle?: string;
  sceneName?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility: string;
  topic?: string;
  rawScript?: string;
  wordItems?: Item[];
  chunkItems?: Item[];
  patternItems?: Item[];
  contextCards?: Item[];
  recommendedGrouping?: Record<string, unknown>;
};

type Draft = {
  courseSlug: string;
  courseTitle?: string;
  visibility: string;
  lessons: Lesson[];
};

const ROOT = process.cwd();
const DRAFT_PATH = path.join(ROOT, 'data', 'intern-extraction-draft.json');
const NORMALIZED_PATH = path.join(ROOT, 'data', 'intern-extraction-normalized.json');
const RAW_SCRIPT_PATH = path.join(ROOT, 'data', 'raw', 'intern-script-decoded.txt');

const ENTITY_BLOCKLIST = new Set([
  'ali',
  'andrew',
  'annette',
  'antoinette',
  'becki',
  'becky',
  'ben',
  'benjamin',
  'cameron',
  'carla',
  'carl',
  'clooney',
  'craigslist',
  'damon',
  'davis',
  'doris',
  'dylan',
  'emily',
  'executive',
  'affleck',
  'fiona',
  'ford',
  'freprino',
  'gabe',
  'gould',
  'greg',
  'harrison',
  'harry',
  'holly',
  'instagram',
  'internet',
  'jane',
  'jason',
  'jules',
  'keller',
  'ken',
  'kurt',
  'lewis',
  'lisa',
  'luke',
  'maddie',
  'matt',
  'max',
  'mia',
  'mike',
  'nicholson',
  'nora',
  'northwestern',
  'owen',
  'paige',
  'paigey',
  'patty',
  'petty',
  'rachel',
  'rory',
  'ruby',
  'samantha',
  'sue',
  'tommy',
  'travelocity',
  'twain',
  'ubering',
  'whittaker',
  'youtube',
  'zuckerberg',
]);

const TOPIC_STOPWORDS = new Set([
  'actually',
  'again',
  'another',
  'around',
  'back',
  'before',
  'better',
  'anybody',
  'anyone',
  'absolutely',
  'beautiful',
  'because',
  'brilliant',
  'call',
  'can',
  'come',
  'company',
  'conversation',
  'congrats',
  'definitely',
  'day',
  'days',
  'deal',
  'doing',
  'excellent',
  'everybody',
  'email',
  'example',
  'figure',
  'find',
  'first',
  'first',
  'friends',
  'going',
  'good',
  'great',
  'hello',
  'guess',
  'happen',
  'hear',
  'home',
  'idea',
  'just',
  'know',
  'important',
  'intern',
  'job',
  'keep',
  'love',
  'like',
  'look',
  'little',
  'make',
  'meeting',
  'more',
  'morning',
  'much',
  'not',
  'need',
  'okay',
  'office',
  'one',
  'please',
  'people',
  'place',
  'problem',
  'really',
  'remember',
  'really',
  'right',
  'seriously',
  'school',
  'see',
  'somebody',
  'someone',
  'something',
  'thank',
  'thanks',
  'start',
  'still',
  'stuff',
  'sure',
  'think',
  'time',
  'today',
  'very',
  'want',
  'wait',
  'work',
  'what',
  'when',
  'where',
  'which',
  'who',
  'why',
  'you',
  'your',
  'and',
  'the',
  'for',
  'with',
]);

const MEANING_OVERRIDES: Record<string, Record<string, { meaningKo: string; contextMeaningKo?: string }>> = {
  'scene-63-tough-crowd-paigey-you-wanna-hit-the': {
    trouble: {
      meaningKo: '문제, 말썽',
      contextMeaningKo: '상대가 일으킨 문제나 골칫거리',
    },
    tough: {
      meaningKo: '힘든, 까다로운',
      contextMeaningKo: '상대 반응이 강하거나 만만치 않은 느낌',
    },
    crowd: {
      meaningKo: '군중, 관객',
      contextMeaningKo: '여러 사람이 모인 분위기나 관중',
    },
    afraid: {
      meaningKo: '두려워하는, 겁먹은',
      contextMeaningKo: '무서워하거나 망설이는 느낌',
    },
  },
};

function stripSpeakerPrefix(line: string) {
  return line.replace(/^\s*[^:\n]{1,40}:\s*/, '').trim();
}

function cleanupText(value: string) {
  return value
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;!?])/g, '$1')
    .replace(/([,.;!?])\s+/g, '$1 ')
    .replace(/^\s*[-–—]\s*/, '')
    .replace(/\s+"/g, ' "')
    .replace(/"\s+/g, '"')
    .trim();
}

function removeContextNames(value: string) {
  return cleanupText(
    value
      .replace(/\b(Ben|Jules|Becky|Cameron|Davis|Matt|Paige|Paigey|Emily|Jane|Fiona|Jason|Lewis|Robby|Keria|Mia|Petty|Ali|Doris)\b(?:'s)?/g, '')
      .replace(/\s+,/g, ',')
      .replace(/,\s+,/g, ',')
      .replace(/\s+/g, ' '),
  );
}

function isMeaningfulContextLine(value: string) {
  const words = value.split(/\s+/).filter(Boolean);
  if (words.length < 4) return false;
  if (/^[.?!,]+$/.test(value)) return false;
  if (/^(okay|oh|uh|hmm|wow|hey|hi|yes|no|true|what|wait|well)\.?$/i.test(value)) return false;
  return true;
}

function normalizeWord(text: string) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}'-]+/gu, ' ').replace(/\s+/g, ' ').trim();
}

function isPersonName(text: string) {
  const normalized = normalizeWord(text).replace(/'s$/, '');
  if (!normalized) return true;
  if (ENTITY_BLOCKLIST.has(normalized)) return true;
  if (/^[A-Z][a-z]+(?:'s)?$/.test(text) && ENTITY_BLOCKLIST.has(normalized)) return true;
  if (/^[A-Z][a-z]+$/.test(text) && ENTITY_BLOCKLIST.has(normalized)) return true;
  if (/^[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+$/.test(text)) return true;
  return false;
}

function isGenericPattern(text: string) {
  const normalized = normalizeWord(text);
  return (
    normalized === 'scene dialogue pattern' ||
    normalized === 'hi' ||
    normalized === 'hey' ||
    normalized === 'ah' ||
    normalized === 'true' ||
    normalized === 'fits' ||
    normalized === 'if' ||
    normalized === 'what' ||
    normalized === 'how' ||
    normalized === 'i think' ||
    normalized === 'i want' ||
    normalized.includes('...') ||
    /^what\b/.test(normalized) && normalized.length <= 12 ||
    /^how\b/.test(normalized) && normalized.length <= 12 ||
    /^if\b/.test(normalized) && normalized.length <= 8
  );
}

function extractPatternText(example: string) {
  const line = cleanupText(stripSpeakerPrefix(example));
  if (!line) return line;

  const clauses = line
    .split(/[.!?]/)
    .map((part) => part.trim())
    .filter(Boolean);

  const questionMark = line.indexOf('?');
  if (questionMark >= 0) {
    const question = cleanupText(line.slice(0, questionMark + 1));
    if (question.split(' ').length >= 3) return question;
  }

  const period = line.indexOf('.');
  if (period >= 0) {
    const slice = cleanupText(line.slice(0, period + 1));
    const words = slice.split(' ').filter(Boolean);
    if (words.length >= 3 && words.length <= 12) return slice;
    if (words.length < 4 && clauses.length >= 3) {
      return `${clauses.slice(0, 3).join('. ')}.`;
    }
    if (words.length < 3 && clauses.length >= 2) {
      return `${clauses.slice(0, 2).join('. ')}.`;
    }
    if (words.length > 12) return `${words.slice(0, 12).join(' ')}...`;
  }

  const comma = line.indexOf(',');
  if (comma >= 0) {
    const slice = cleanupText(line.slice(0, comma));
    const words = slice.split(' ').filter(Boolean);
    if (words.length >= 3 && words.length <= 12) return slice;
    return `${words.slice(0, 12).join(' ')}...`;
  }

  const words = line.split(' ').filter(Boolean);
  if (words.length < 4 && clauses.length >= 3) {
    return `${clauses.slice(0, 3).join('. ')}.`;
  }
  if (words.length < 3 && clauses.length >= 2) {
    return `${clauses.slice(0, 2).join('. ')}.`;
  }
  if (words.length <= 12) return line;
  return `${words.slice(0, 12).join(' ')}...`;
}

function extractContextText(lesson: Lesson) {
  const lines = (lesson.rawScript ?? '')
    .split(/\r?\n/)
    .map((line) => removeContextNames(cleanupText(stripSpeakerPrefix(line))))
    .filter(Boolean);

  const raw = lines.find(isMeaningfulContextLine) ?? removeContextNames(cleanupText(stripSpeakerPrefix(lesson.lessonTitle ?? '')));
  if (!raw) return lesson.lessonSlug;

  const quoted = raw.match(/"([^"]{3,80})"/)?.[1];
  if (quoted) {
    const firstTwoSentences = quoted
      .split(/[.!?]/)
      .map((part) => part.trim())
      .filter(Boolean)
      .slice(0, 2)
      .join('. ');
    if (firstTwoSentences) return firstTwoSentences;
  }

  const afterSaid = raw.match(/said[,:\s]+"?([^"]{3,80})/i)?.[1];
  if (afterSaid) {
    const firstSentence = afterSaid.split(/[.!?]/)[0].trim();
    if (firstSentence) return firstSentence;
  }

  const firstSentence = raw.split(/[.!?]/)[0].trim();
  if (firstSentence) return firstSentence;

  return lesson.lessonSlug;
}

function extractContextMeaning(lesson: Lesson, contextText: string) {
  const anchor = cleanupText(contextText);

  if (anchor) {
    return `이 장면은 "${anchor}" 같은 흐름의 대사를 기억하는 카드`;
  }

  return `이 장면의 핵심 흐름을 기억하는 카드`;
}

function pickExample(item: Item, rawScript?: string) {
  const prompt = buildPromptSentenceSource({
    rawScript: rawScript ?? null,
    originalLine: item.originalLine ?? null,
    exampleEn: item.exampleEn ?? item.usageExamples?.[0] ?? null,
    word: item.text,
  });

  const example = cleanupText(prompt || item.usageExamples?.[0] || item.exampleEn || item.originalLine || '');
  return example || undefined;
}

function buildTopic(lesson: Lesson) {
  const candidates = new Map<string, { text: string; score: number }>();

  const add = (text: string, score: number) => {
    const normalized = normalizeWord(text);
    if (!normalized) return;
    if (TOPIC_STOPWORDS.has(normalized)) return;
    if (ENTITY_BLOCKLIST.has(normalized.replace(/'s$/, ''))) return;
    const existing = candidates.get(normalized);
    if (!existing || score > existing.score) {
      candidates.set(normalized, { text: normalized, score });
    }
  };

  for (const item of [...(lesson.wordItems ?? []), ...(lesson.chunkItems ?? [])]) {
    const text = item.text?.trim();
    if (!text) continue;
    const score =
      (item.importance ?? 0) * 10 +
      (item.speakingUsefulness ?? 0) * 3 +
      ((item.usageExamples?.[0]?.length ?? item.exampleEn?.length ?? 0) > 0 ? 1 : 0);
    add(text, score);
  }

  const words = [...candidates.values()]
    .sort((a, b) => b.score - a.score || a.text.localeCompare(b.text))
    .slice(0, 5)
    .map((entry) => entry.text);

  return words.length > 0 ? words.join(', ') : 'scene, dialogue, vocabulary';
}

function buildContextMeaning(topic: string) {
  return `장면의 핵심 키워드: ${topic}`;
}

function cleanLesson(lesson: Lesson) {
  const next = structuredClone(lesson) as Lesson;
  next.topic = buildTopic(lesson);

  const wordItems = (next.wordItems ?? []).filter((item) => {
    const text = item.text?.trim() ?? '';
    if (!text) return false;
    if (isPersonName(text)) return false;
    const normalized = normalizeWord(text);
    if (ENTITY_BLOCKLIST.has(normalized.replace(/'s$/, ''))) return false;
    return true;
  });
  next.wordItems = wordItems;

  for (const item of next.wordItems ?? []) {
    const override = MEANING_OVERRIDES[lesson.lessonSlug]?.[item.text.toLowerCase()];
    if (override) {
      item.meaningKo = override.meaningKo;
      item.contextMeaningKo = override.contextMeaningKo ?? item.contextMeaningKo;
    }
  }

  for (const item of next.patternItems ?? []) {
    item.text = cleanupText(item.text);
    const example = pickExample(item, lesson.rawScript);
    const words = item.text.split(' ').filter(Boolean);
    if (isGenericPattern(item.text) || words.length <= 4) {
      const grounded = extractPatternText(example ?? '');
      if (grounded) item.text = grounded;
    }
    item.meaningKo = cleanupText(item.meaningKo ?? '');
    if (!item.meaningKo && example) {
      item.meaningKo = cleanupText(example);
    }
    if (example) {
      item.exampleEn = example;
      item.originalLine = example;
      item.usageExamples = [example];
    }
  }

  for (const card of next.contextCards ?? []) {
    const contextText = extractContextText(lesson);
    card.text = contextText;
    card.meaningKo = extractContextMeaning(lesson, contextText);
    card.contextMeaningKo = '장면 전체를 회상하는 카드';
    card.tags = Array.from(new Set([...(card.tags ?? []), 'context'])).filter(Boolean);
    const example = pickExample(card, lesson.rawScript) ?? cleanupText(stripSpeakerPrefix((lesson.rawScript ?? '').split(/\r?\n/).find(Boolean) ?? ''));
    if (example) {
      card.exampleEn = example;
      card.originalLine = example;
      card.usageExamples = [example];
    }
  }

  for (const item of next.wordItems ?? []) {
    const example = pickExample(item, lesson.rawScript);
    if (example) {
      item.exampleEn = example;
      item.originalLine = example;
      item.usageExamples = [example];
    }
  }

  for (const item of next.chunkItems ?? []) {
    const example = pickExample(item, lesson.rawScript);
    if (example) {
      item.exampleEn = example;
      item.originalLine = example;
      item.usageExamples = [example];
    }
  }

  return next;
}

async function main() {
  const raw = await fs.readFile(DRAFT_PATH, 'utf8');
  const draft = JSON.parse(raw) as Draft;
  const refinedLessons = draft.lessons.map(cleanLesson);
  const refinedDraft: Draft = {
    ...draft,
    lessons: refinedLessons,
  };

  const normalized = normalizeLearningDraft(refinedDraft as any);

  await fs.writeFile(DRAFT_PATH, `${JSON.stringify(refinedDraft, null, 2)}\n`, 'utf8');
  await fs.writeFile(NORMALIZED_PATH, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  const totals = {
    lessons: refinedDraft.lessons.length,
    words: refinedDraft.lessons.reduce((sum, lesson) => sum + (lesson.wordItems?.length ?? 0), 0),
    chunks: refinedDraft.lessons.reduce((sum, lesson) => sum + (lesson.chunkItems?.length ?? 0), 0),
    patterns: refinedDraft.lessons.reduce((sum, lesson) => sum + (lesson.patternItems?.length ?? 0), 0),
    contexts: refinedDraft.lessons.reduce((sum, lesson) => sum + (lesson.contextCards?.length ?? 0), 0),
  };

  const removedWords = draft.lessons.reduce(
    (sum, lesson, index) => sum + ((lesson.wordItems?.length ?? 0) - (refinedLessons[index]?.wordItems?.length ?? 0)),
    0,
  );

  console.log(
    `[refine-intern] lessons=${totals.lessons}, words=${totals.words}, chunks=${totals.chunks}, patterns=${totals.patterns}, contexts=${totals.contexts}, removedWords=${removedWords}`,
  );
}

main().catch((error) => {
  console.error('[refine-intern] failed');
  console.error(error);
  process.exitCode = 1;
});
