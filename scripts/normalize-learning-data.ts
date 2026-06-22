import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeLearningDraft, type NormalizedDraft } from './learning-data-normalizer';

type DraftInput = Omit<NormalizedDraft, 'schemaVersion' | 'normalizedAt'>;

async function main() {
  const args = process.argv.slice(2);
  const root = process.cwd();
  const explicitPaths = args.filter((arg) => !arg.startsWith('--'));
  const inputPath = explicitPaths[0]
    ? path.resolve(root, explicitPaths[0])
    : path.join(root, 'data', 'intern-extraction-draft.json');
  const outputArg = explicitPaths[1];
  const outputPath = outputArg
    ? path.resolve(root, outputArg)
    : path.join(
        root,
        'data',
        `${path.basename(inputPath, '.json').replace(/-draft$/, '')}-normalized.json`,
      );

  const raw = await fs.readFile(inputPath, 'utf8');
  const input = JSON.parse(raw) as DraftInput;
  const normalized = normalizeLearningDraft(input);

  await fs.writeFile(outputPath, `${JSON.stringify(normalized, null, 2)}\n`, 'utf8');

  console.log(`[normalize] wrote ${outputPath}`);
  console.log(
    `[normalize] lessons=${normalized.lessons.length}, word=${normalized.lessons.reduce((sum, lesson) => sum + (lesson.wordItems?.length ?? 0), 0)}`,
  );
}

main().catch((error) => {
  console.error('[normalize] failed');
  console.error(error);
  process.exitCode = 1;
});
