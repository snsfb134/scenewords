import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeLearningDraft } from './learning-data-normalizer';

async function main() {
  const root = process.cwd();
  const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
  const inputPath = path.resolve(root, args[0] ?? path.join(root, 'data', 'intern_full_learning_dataset_v2.json'));
  const draftPath = path.join(root, 'data', 'intern-extraction-draft.json');
  const normalizedPath = path.join(root, 'data', 'intern-extraction-normalized.json');

  const raw = await fs.readFile(inputPath, 'utf8');
  const input = JSON.parse(raw);
  const normalized = normalizeLearningDraft(input);

  await fs.writeFile(draftPath, `${JSON.stringify(input, null, 2)}\n`, 'utf8');
  await fs.writeFile(normalizedPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  const totalWordItems = normalized.lessons.reduce((sum, lesson) => sum + (lesson.wordItems?.length ?? 0), 0);
  const totalChunkItems = normalized.lessons.reduce((sum, lesson) => sum + (lesson.chunkItems?.length ?? 0), 0);
  const totalPatternItems = normalized.lessons.reduce((sum, lesson) => sum + (lesson.patternItems?.length ?? 0), 0);
  const totalContextCards = normalized.lessons.reduce((sum, lesson) => sum + (lesson.contextCards?.length ?? 0), 0);

  console.log(`[sync-intern] source=${inputPath}`);
  console.log(`[sync-intern] lessons=${normalized.lessons.length}, word=${totalWordItems}, chunk=${totalChunkItems}, pattern=${totalPatternItems}, context=${totalContextCards}`);
}

main().catch((error) => {
  console.error('[sync-intern] failed');
  console.error(error);
  process.exitCode = 1;
});
