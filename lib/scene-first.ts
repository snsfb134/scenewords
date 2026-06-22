export type SceneFirstWord = { lemma: string; chunkId: string; sourceStart: number; sourceEnd: number };
export type SceneFirstChunk = { id: string; sourceTextEn: string; sourceStart: number; sourceEnd: number; wordLemmas: string[] };
export type SceneFirstPassage = { chunkIds: string[]; sourceTextEn: string; supplementalEn?: string };
export type SceneFirstScene = { sourceTextEn: string; chunks: SceneFirstChunk[]; words: SceneFirstWord[]; passages: SceneFirstPassage[] };

const HARD_EXCLUSIONS = new Set(['hello', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']);

export function validateSceneFirstScene(scene: SceneFirstScene): string[] {
  const errors: string[] = [];
  const source = normalize(scene.sourceTextEn);
  const chunkIds = new Set(scene.chunks.map((chunk) => chunk.id));
  const lexemes = new Set<string>();

  for (const chunk of scene.chunks) {
    if (!source.includes(normalize(chunk.sourceTextEn))) errors.push(`chunk ${chunk.id} is not grounded in scene source`);
    for (const lemma of chunk.wordLemmas) {
      if (HARD_EXCLUSIONS.has(normalize(lemma))) errors.push(`hard-excluded lexeme ${lemma}`);
    }
  }
  for (const word of scene.words) {
    const lemma = normalize(word.lemma);
    if (HARD_EXCLUSIONS.has(lemma)) errors.push(`hard-excluded lexeme ${word.lemma}`);
    if (lexemes.has(lemma)) errors.push(`duplicate lexeme ${word.lemma}`);
    lexemes.add(lemma);
    if (!chunkIds.has(word.chunkId)) errors.push(`word ${word.lemma} has no chunk`);
  }
  for (const passage of scene.passages) {
    if (passage.chunkIds.length === 0) errors.push('passage has no chunks');
    if (passage.chunkIds.some((id) => !chunkIds.has(id))) errors.push('passage references an unknown chunk');
    if (!source.includes(normalize(passage.sourceTextEn))) errors.push('passage is not grounded in scene source');
    if (passage.supplementalEn && !passage.sourceTextEn.trim()) errors.push('supplemental text requires source text');
  }
  return errors;
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}
