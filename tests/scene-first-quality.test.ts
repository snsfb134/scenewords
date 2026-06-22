import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { validateSceneFirstScene, type SceneFirstScene } from '../lib/scene-first';

function loadPilot() {
  const filePath = path.join(process.cwd(), 'data', 'scene-first-pilot.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as { scene: SceneFirstScene };
}

test('scene-first pilot is grounded and links each word through a chunk into a passage', () => {
  const { scene } = loadPilot();
  assert.deepEqual(validateSceneFirstScene(scene), []);

  const chunkIdsInPassages = new Set(scene.passages.flatMap((passage) => passage.chunkIds));
  for (const word of scene.words) {
    assert.ok(chunkIdsInPassages.has(word.chunkId), `${word.lemma} must reach a scene passage through its chunk`);
  }
});

test('hard exclusions and duplicate lexemes block a scene revision', () => {
  const { scene } = loadPilot();
  const invalid = structuredClone(scene);
  invalid.words.push({ lemma: 'hello', chunkId: 'c1', sourceStart: 0, sourceEnd: 5 });
  invalid.words.push({ lemma: 'applicant', chunkId: 'c2', sourceStart: 43, sourceEnd: 52 });

  const errors = validateSceneFirstScene(invalid);
  assert.ok(errors.some((error) => error.includes('hard-excluded lexeme hello')));
  assert.ok(errors.some((error) => error.includes('duplicate lexeme applicant')));
});

test('supplemental text cannot exist without a source passage', () => {
  const { scene } = loadPilot();
  const invalid = structuredClone(scene);
  invalid.passages[0].sourceTextEn = '';
  invalid.passages[0].supplementalEn = 'This must not be publishable alone.';

  const errors = validateSceneFirstScene(invalid);
  assert.ok(errors.some((error) => error.includes('supplemental text requires source text')));
});
