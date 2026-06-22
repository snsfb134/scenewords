import fs from 'node:fs/promises';
import path from 'node:path';

type Lesson = {
  lessonSlug: string;
  lessonTitle: string;
  sceneName?: string;
  topic?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility?: string;
  rawScript?: string;
  wordItems?: unknown[];
  chunkItems?: unknown[];
  patternItems?: unknown[];
  contextCards?: unknown[];
  recommendedGrouping?: unknown;
};

type Draft = {
  courseSlug: string;
  courseTitle?: string;
  visibility: string;
  lessons: Lesson[];
};

const TOPIC_MAP: Record<string, string> = {
  'chapter-25-roadtrip': 'road trip, gas station, scenic route, tollbooth, winter driving',
  'chapter-30-christmas-in-nyc': 'new york, christmas, crowds, ordering, subway',
  'chapter-31-family-christmas': 'christmas, family, gifts, lasagna, movie',
  'chapter-32-new-year': 'new year, family, bonfire, s\'mores, rural house',
  'chapter-33-custom-orders': 'ordering, custom menu, coffee, sandwich, fast casual',
  'chapter-34-winter-routine': 'winter routine, snow, shoveling, layers, cooking',
  'chapter-35-tip-up-town': 'winter festival, food trucks, ice fishing, snowmobile, cold weather',
  'chapter-36-drive-thru': 'drive-thru, coffee, fast food, ordering, caffeine',
  'chapter-37-nyc-travel-top10': 'new york, travel, attractions, bagels, subway',
  'chapter-38-nyc-korean-food': 'new york, korean food, barbecue, ordering, line',
  'chapter-39-football-game': 'football game, tailgate, stadium, cold weather, touchdown',
  'chapter-40-parents-day-60': 'family, parents day, busan, dinner, travel',
};

const TITLE_MAP: Record<string, string> = {
  'chapter-25-roadtrip': 'Chapter 25: Road Trip',
  'chapter-30-christmas-in-nyc': 'Chapter 30: Christmas in NYC',
  'chapter-31-family-christmas': 'Chapter 31: Family Christmas',
  'chapter-32-new-year': 'Chapter 32: New Year',
  'chapter-33-custom-orders': 'Chapter 33: Custom Orders',
  'chapter-34-winter-routine': 'Chapter 34: Winter Routine',
  'chapter-35-tip-up-town': 'Chapter 35: Tip Up Town',
  'chapter-36-drive-thru': 'Chapter 36: Drive-Thru',
  'chapter-37-nyc-travel-top10': 'Chapter 37: NYC Travel Top 10',
  'chapter-38-nyc-korean-food': 'Chapter 38: NYC Korean Food',
  'chapter-39-football-game': 'Chapter 39: Football Game',
  'chapter-40-parents-day-60': 'Chapter 40: Parents Day',
};

function inferSceneName(title: string) {
  return title.replace(/^Chapter\s+\d+:\s*/, '').trim();
}

async function main() {
  const root = process.cwd();
  const draftPath = path.join(root, 'data', 'kelly-sample-draft.json');
  const normalizedPath = path.join(root, 'data', 'kelly-sample-normalized.json');
  const rawDraft = await fs.readFile(draftPath, 'utf8');
  const draft = JSON.parse(rawDraft) as Draft;

  for (const lesson of draft.lessons) {
    const title = TITLE_MAP[lesson.lessonSlug];
    if (title) {
      lesson.lessonTitle = title;
      lesson.sceneName = inferSceneName(title);
    }

    const topic = TOPIC_MAP[lesson.lessonSlug];
    if (topic) {
      lesson.topic = topic;
    }
  }

  const normalized = JSON.parse(JSON.stringify(draft));
  normalized.schemaVersion = 1;
  normalized.normalizedAt = new Date().toISOString();

  await fs.writeFile(draftPath, JSON.stringify(draft, null, 2) + '\n');
  await fs.writeFile(normalizedPath, JSON.stringify(normalized, null, 2) + '\n');

  console.log(`Aligned Kelly metadata for ${draft.lessons.length} lessons`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
