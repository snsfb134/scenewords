type ScriptWindowInput = {
  rawScript?: string | null;
  originalLine?: string | null;
  exampleEn?: string | null;
  word?: string | null;
  mode?: 'chunk' | 'scene';
};

function normalizeText(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

function splitSentences(rawScript: string) {
  const normalized = normalizeText(rawScript.replace(/\r/g, ' ').replace(/\n+/g, ' '));
  if (!normalized) return [];

  const matches = normalized.match(/[^.!?]+[.!?]["'”’]*/g);
  if (!matches) {
    return [normalized];
  }

  return matches.map((part) => part.trim()).filter(Boolean);
}

function findSentenceIndex(sentences: string[], query: string) {
  const loweredQuery = query.toLowerCase().trim();
  if (!loweredQuery) return -1;

  return sentences.findIndex((sentence) => sentence.toLowerCase().includes(loweredQuery));
}

function shouldExtendToNext(sentence: string) {
  const compact = sentence.trim();
  return compact.length < 45 || compact.endsWith('?') || compact.endsWith('…') || /^(and|but|so)\b/i.test(compact);
}

function buildSceneWindow(sentences: string[], index: number) {
  const window: string[] = [];
  const start = Math.max(0, index - 1);
  const end = Math.min(sentences.length - 1, index + 1);

  for (let cursor = start; cursor <= end; cursor += 1) {
    const sentence = sentences[cursor]?.trim();
    if (sentence) {
      window.push(sentence);
    }
  }

  let expansionCursor = index + 2;
  while (window.join(' ').length < 180 && expansionCursor < sentences.length && window.length < 5) {
    const sentence = sentences[expansionCursor]?.trim();
    if (sentence) {
      window.push(sentence);
    }
    expansionCursor += 1;
  }

  return normalizeText(window.join(' '));
}

export function buildPromptSentenceSource(input: ScriptWindowInput) {
  const rawScript = input.rawScript?.trim();
  const fallback = normalizeText(input.originalLine?.trim() || input.exampleEn?.trim() || '');
  const queryCandidates = [input.originalLine, input.exampleEn, input.word].filter((value): value is string => Boolean(value && value.trim()));

  if (!rawScript) {
    return fallback;
  }

  const sentences = splitSentences(rawScript);
  if (sentences.length === 0) {
    return fallback;
  }

  for (const query of queryCandidates) {
    const index = findSentenceIndex(sentences, query);
    if (index < 0) continue;

    const current = sentences[index];
    const previous = index > 0 ? sentences[index - 1] : '';
    const next = index < sentences.length - 1 ? sentences[index + 1] : '';

    if (input.mode === 'scene') {
      const sceneWindow = buildSceneWindow(sentences, index);
      if (sceneWindow) {
        return sceneWindow;
      }
    }

    if (shouldExtendToNext(current) && next) {
      return normalizeText([current, next].filter(Boolean).join(' '));
    }

    if (previous && current.length < 30 && !/^[A-Z][a-z]+:\s/.test(current)) {
      return normalizeText([previous, current].filter(Boolean).join(' '));
    }

    return current;
  }

  return fallback;
}
