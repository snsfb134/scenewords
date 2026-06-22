import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeLearningDraft } from './learning-data-normalizer';

const ROOT = process.cwd();
const DRAFT_PATH = path.join(ROOT, 'data', 'kelly-sample-draft.json');
const NORMALIZED_PATH = path.join(ROOT, 'data', 'kelly-sample-normalized.json');

const WORDS_TO_REMOVE = new Set([
  'roadside',
  'sunrise',
  'sunset',
  'compass',
  'pickup',
  'wander',
  'coast',
  'mountain',
  'viewpoint',
  'companion',
  'adventure',
]);

type Visibility = 'public' | 'private' | 'demo' | 'archived';

async function main() {
  const raw = await fs.readFile(DRAFT_PATH, 'utf8');
  const draft = JSON.parse(raw) as {
    courseSlug: string;
    courseTitle?: string;
    visibility: Visibility;
    lessons: Array<{
      lessonSlug: string;
      lessonTitle?: string;
      sceneName?: string;
      sourceType?: string;
      sourceUrl?: string;
      visibility: Visibility;
      topic?: string;
      rawScript?: string;
      wordItems?: Array<{ text: string; [key: string]: unknown }>;
      chunkItems?: Array<{ text: string; [key: string]: unknown }>;
      patternItems?: Array<{ text: string; [key: string]: unknown }>;
      contextCards?: Array<{ text: string; [key: string]: unknown }>;
      recommendedGrouping?: Record<string, unknown>;
    }>;
  };

  const lesson = draft.lessons[0];
  if (!lesson) {
    throw new Error('expected one Kelly lesson');
  }

  lesson.lessonTitle = 'Chapter 25: Road Trip Planning';
  lesson.sceneName = 'Road Trip Planning';
  lesson.topic = 'road trip, scenic route, fuel stop, navigation';
  lesson.rawScript = [
    'Traveler: We are ready to hit the road early.',
    'Navigator: Maybe we should take the scenic route.',
    'Traveler: Let us make a quick stop to fill up the tank.',
    'Navigator: Pull over if you need to refill.',
    'Traveler: Keep an eye on the map and the dashboard.',
    'Navigator: The route looks longer than expected, but the reservation is set at the campground.',
    'Traveler: Use the shortcut if the detour gets bad.',
    'Navigator: It is a long drive, but the mileage looks fine.',
    'Traveler: We have the cabin booked, the luggage packed, and the itinerary ready.',
    'Navigator: At the gas station, we can make a quick stop and check-in before arrival.',
    'Traveler: The pit stop is near the landmark, so the fuel is easy to refill.',
    'Navigator: The road feels like the middle of nowhere, but the adventure is worth it.',
    'Traveler: Let us get back on track and enjoy the journey.',
  ].join('\n');

  lesson.wordItems = (lesson.wordItems ?? []).filter((item) => !WORDS_TO_REMOVE.has(item.text));
  lesson.wordItems = lesson.wordItems?.map((item) => {
    if (item.text === 'mileage') {
      return {
        ...item,
        contextMeaningKo: '이 장면에서는 연료와 거리를 함께 체크하는 말',
      };
    }

    if (item.text === 'route') {
      return {
        ...item,
        meaningKo: '경로, 길',
        contextMeaningKo: '목적지까지 가는 길을 말할 때 쓰는 단어',
      };
    }

    if (item.text === 'itinerary') {
      return {
        ...item,
        contextMeaningKo: '여행의 순서와 흐름을 미리 정리하는 말',
      };
    }

    return item;
  });

  lesson.contextCards = (lesson.contextCards ?? []).map((card) => {
    if (card.text === 'hit the road') {
      return {
        ...card,
        sceneKo: '여행을 시작하려고 차를 출발시키는 장면',
      };
    }

    if (card.text === 'take the scenic route') {
      return {
        ...card,
        sceneKo: '조금 돌아가도 풍경을 보면서 가려는 장면',
      };
    }

    if (card.text === 'make a quick stop') {
      return {
        ...card,
        sceneKo: '주유소나 휴게소에 잠깐 들렀다 다시 출발하는 장면',
      };
    }

    return card;
  });

  lesson.recommendedGrouping = {
    word: { strategy: 'flexible_sets', recommendedGroupSize: 10, estimatedGroups: 2 },
    chunk: { strategy: 'flexible_sets', recommendedGroupSize: 5, estimatedGroups: 2 },
    pattern: { strategy: 'single_set', recommendedGroupSize: 4, estimatedGroups: 1 },
    context: { strategy: 'lesson_pack', estimatedGroups: 1 },
  };

  const normalized = normalizeLearningDraft(draft as Parameters<typeof normalizeLearningDraft>[0]);

  await fs.writeFile(DRAFT_PATH, `${JSON.stringify(draft, null, 2)}\n`, 'utf8');
  await fs.writeFile(NORMALIZED_PATH, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  console.log(
    `[refine-kelly] lessons=${draft.lessons.length}, words=${lesson.wordItems?.length ?? 0}, chunks=${lesson.chunkItems?.length ?? 0}, patterns=${lesson.patternItems?.length ?? 0}, contexts=${lesson.contextCards?.length ?? 0}`,
  );
}

main().catch((error) => {
  console.error('[refine-kelly] failed');
  console.error(error);
  process.exitCode = 1;
});
