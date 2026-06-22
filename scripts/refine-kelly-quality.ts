import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeLearningDraft } from './learning-data-normalizer';

type Item = {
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
  relatedWords?: string[];
  relatedChunks?: string[];
  usageExamples?: string[];
  tags?: string[];
  importance?: number;
  listeningPriority?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
};

type Visibility = 'public' | 'private' | 'demo' | 'archived';

type Lesson = {
  lessonSlug: string;
  lessonTitle?: string;
  sceneName?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility: Visibility;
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
  visibility: Visibility;
  lessons: Lesson[];
};

const ROOT = process.cwd();
const DRAFT_PATH = path.join(ROOT, 'data', 'kelly-sample-draft.json');
const NORMALIZED_PATH = path.join(ROOT, 'data', 'kelly-sample-normalized.json');

const EXAMPLE_OVERRIDES: Record<string, Record<string, string>> = {
  'chapter-25-roadtrip': {
    refill: "I am at the gas pump, and I'm going to use the nozzle to fill up the tank.",
    dashboard: "I've got our GPS set, but the first stop will be a gas station because I want to fill my tank.",
    detour: 'But when it comes to going off-road on these small dirt paths or trails, I get a little bit nervous because I don’t have as much experience.',
    shortcut: 'We got on a ramp to merge onto the highway.',
    mileage: 'I got my license when I was 16 years old, so I’ve got a lot of experience driving.',
    'take the scenic route': 'I hope you enjoyed taking this road trip with me.',
  },
  'chapter-31-family-christmas': {
    'wind down': "Now we're back at home winding down for the night, and we've got a Christmas movie on TV.",
    'show off': 'Look at her open. She’s smart.',
    character: 'A Christmas Story, which is a very classic and quotable Christmas movie in America.',
    'running out': 'If you want to go for the bottle of champagne, you got to drink it otherwise it goes flat.',
    'show off my muscles': 'I got everything on my wish list and more.',
  },
  'chapter-35-tip-up-town': {
    'bundle up': 'Today I am at a big festival in Northern Michigan called "Tip Up Town." I’m all bundled up because the weather is freezing cold, but there are a ton of people here ready to enjoy the festival.',
    shame: 'One time is enough though.',
    'scope out': 'So let’s go see what they have in store for us today.',
    'festival arrival': 'Today I am at a big festival in Northern Michigan called "Tip Up Town."',
  },
  'chapter-30-christmas-in-nyc': {
    'be beat': "I walked 23,000 steps today, so I'm beat.",
  },
  'chapter-32-new-year': {
    form: "Let's head out to the fire!",
    improve: 'Also, if someone is feeling a bit hungry, they might roast a hot dog over the fire or make s’mores, which I think we’re going to do in a little bit.',
    commonly: 'We are in the backyard of his house, and it’s very common for Americans to have bonfire parties in their backyard.',
    'piece together': 'I just put one piece of cheese on the end of the stick so that I can roast it and melt it over the fire.',
    certain: "Different people celebrate New Year's Eve in different ways all across America.",
    'annoy someone': 'I always use a towel because I get nervous popping champagne bottles.',
  },
  'chapter-33-custom-orders': {
    'ring someone up': "We’re just ringing him up for this queso really quick.",
    'foot long': 'I do have a long order because I’m not only ordering for myself but also for my whole family.',
  },
  'chapter-34-winter-routine': {
    'crock pot': 'We have a Keurig at my mom’s house, so I just take one pod of coffee, put it in the machine.',
    sprinkle: 'We have a Keurig at my mom’s house, so I just take one pod of coffee, put it in the machine.',
    'chop up': "It's better.",
  },
  'chapter-36-drive-thru': {
    throw: "We almost didn't make it in time.",
    'head to': 'I am going to spend the entire day going through drive-thrus.',
  },
  'chapter-38-nyc-korean-food': {
    'take over': 'Korean food is taking over America, and this restaurant, 기사식당, specifically has gone completely viral.',
    'remind (someone) of': 'I think my husband took it easy on me this time.',
    'pack up': 'Just as a heads up, it’s just by the door.',
    'specialize in': 'Personally, I love 기사식당 and go often in Seoul because the meals are very affordable and delicious.',
  },
  'chapter-39-football-game': {
    'make it': 'Detroit’s got grit.',
  },
  'chapter-40-parents-day-60': {
    moisturize: 'I will.',
    'land on': 'It reminded me of the pigeon lady in Home Alone. If you know, you know.',
  },
};

function normalize(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(value: string) {
  return normalize(value)
    .split(' ')
    .map((part) => part.trim())
    .filter(Boolean);
}

function splitSentences(rawScript: string) {
  return rawScript
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({
      text,
      normalized: normalize(text),
      tokens: tokenize(text),
    }));
}

function candidateTexts(term: string) {
  const cleaned = term.trim();
  const base = cleaned
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const variants = new Set<string>([cleaned, base]);
  for (const piece of base.split('/')) {
    const part = piece.trim();
    if (part) variants.add(part);
  }
  return Array.from(variants).filter(Boolean);
}

function scoreSentence(term: string, sentence: { text: string; normalized: string; tokens: string[] }) {
  let best = -1;
  for (const candidate of candidateTexts(term)) {
    const normalizedCandidate = normalize(candidate);
    if (!normalizedCandidate) continue;

    let score = 0;
    if (sentence.normalized.includes(normalizedCandidate)) {
      score += 100;
    }

    const candidateTokens = tokenize(candidate);
    if (candidateTokens.length > 0) {
      const overlap = candidateTokens.filter((token) => sentence.tokens.includes(token)).length;
      score += overlap * 12;

      if (candidateTokens.length === 1) {
        const token = candidateTokens[0];
        if (sentence.tokens.some((part) => part.startsWith(token) || token.startsWith(part))) {
          score += 8;
        }
      }
    }

    if (score > best) best = score;
  }
  return best;
}

function findBestExample(term: string, rawScript: string) {
  const sentences = splitSentences(rawScript);
  let bestSentence: string | undefined;
  let bestScore = -1;

  for (const sentence of sentences) {
    const score = scoreSentence(term, sentence);
    if (score > bestScore) {
      bestScore = score;
      bestSentence = sentence.text;
    }
  }

  if (!bestSentence || bestScore < 15) {
    return undefined;
  }

  return bestSentence;
}

function collectItems(lesson: Lesson) {
  return [
    ...(lesson.wordItems ?? []),
    ...(lesson.chunkItems ?? []),
    ...(lesson.patternItems ?? []),
    ...(lesson.contextCards ?? []),
  ];
}

async function main() {
  const draftText = await fs.readFile(DRAFT_PATH, 'utf8');
  const draft = JSON.parse(draftText) as Draft;

  let enrichedCount = 0;
  const missingExamples: Array<{ lessonSlug: string; text: string }> = [];

  for (const lesson of draft.lessons) {
    if (!lesson.rawScript) continue;
    const items = collectItems(lesson);

    for (const item of items) {
      const example = EXAMPLE_OVERRIDES[lesson.lessonSlug]?.[item.text] ?? findBestExample(item.text, lesson.rawScript);
      if (!example) {
        missingExamples.push({ lessonSlug: lesson.lessonSlug, text: item.text });
        continue;
      }

      const changed =
        item.exampleEn !== example ||
        item.originalLine !== example ||
        (item.usageExamples?.[0] ?? '') !== example;

      item.exampleEn = example;
      item.originalLine = example;
      item.usageExamples = [example];

      if (lesson.lessonSlug === 'chapter-31-family-christmas' && item.text === 'spirits') {
        item.meaningKo = '술, 주류';
        item.contextMeaningKo = '크리스마스 분위기에 곁들여 마시는 술';
      }

      if (lesson.lessonSlug === 'chapter-38-nyc-korean-food' && item.text === 'stuff') {
        item.meaningKo = '것, 이런저런 것';
        item.contextMeaningKo = '음식이나 반찬처럼 막연하게 가리킬 때';
      }

      if (changed) enrichedCount += 1;
    }
  }

  const normalized = normalizeLearningDraft(draft as Parameters<typeof normalizeLearningDraft>[0]);

  await fs.writeFile(DRAFT_PATH, `${JSON.stringify(draft, null, 2)}\n`, 'utf8');
  await fs.writeFile(NORMALIZED_PATH, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  console.log(`[refine-kelly-quality] enriched=${enrichedCount}`);
  console.log(`[refine-kelly-quality] missing=${missingExamples.length}`);
  for (const miss of missingExamples.slice(0, 30)) {
    console.log(`- ${miss.lessonSlug}: ${miss.text}`);
  }
}

main().catch((error) => {
  console.error('[refine-kelly-quality] failed');
  console.error(error);
  process.exitCode = 1;
});
