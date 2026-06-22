import fs from 'node:fs/promises';
import path from 'node:path';

import { validateSceneFirstScene } from '@/lib/scene-first';

async function main() {
  const filePath = path.join(process.cwd(), 'data', 'scene-first-pilot.json');
  const pilot = JSON.parse(await fs.readFile(filePath, 'utf8')) as { scene: Parameters<typeof validateSceneFirstScene>[0] };
  const errors = validateSceneFirstScene(pilot.scene);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('[scene-first] pilot passed');
}

main().catch((error) => { console.error(error); process.exitCode = 1; });
