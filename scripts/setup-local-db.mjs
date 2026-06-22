import { rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

const databaseFile = new URL('../prisma/dev.db', import.meta.url);

function runNode(args, label, input) {
  const result = spawnSync(process.execPath, args, {
    cwd: process.cwd(),
    encoding: 'utf8',
    ...(input ? { input } : {}),
  });

  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || `Failed to run ${label}`);
  }
}

async function main() {
  await rm(databaseFile, { force: true });

  const diff = spawnSync(
    'npx',
    ['prisma', 'migrate', 'diff', '--from-empty', '--to-schema-datamodel', 'prisma/schema.prisma', '--script'],
    {
      cwd: process.cwd(),
      encoding: 'utf8',
    },
  );

  if (diff.status !== 0) {
    throw new Error(diff.stderr || diff.stdout || 'Failed to generate SQLite schema SQL');
  }

  const execute = spawnSync('npx', ['prisma', 'db', 'execute', '--schema', 'prisma/schema.prisma', '--stdin'], {
    cwd: process.cwd(),
    encoding: 'utf8',
    input: diff.stdout,
  });

  if (execute.status !== 0) {
    throw new Error(execute.stderr || execute.stdout || 'Failed to execute SQLite schema SQL');
  }

  // Seed reviewers before import so persisted review decisions keep their reviewer relation.
  runNode(['--import', 'tsx', 'prisma/seed.ts'], 'reviewer user seed');
  runNode(['--import', 'tsx', 'scripts/normalize-learning-data.ts', 'data/intern-extraction-draft.json', 'data/intern-extraction-normalized.json'], 'intern learning data normalization');
  runNode(['--import', 'tsx', 'scripts/normalize-learning-data.ts', 'data/kelly-sample-draft.json', 'data/kelly-sample-normalized.json'], 'kelly sample normalization');
  runNode(['--import', 'tsx', 'scripts/import-learning-data.ts', 'data/intern-extraction-normalized.json'], 'learning data import');
  runNode(['--import', 'tsx', 'scripts/import-learning-data.ts', 'data/kelly-sample-normalized.json'], 'kelly sample import');
  await import('./seed-local.mjs');
  console.log('Local SQLite database initialized.');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
