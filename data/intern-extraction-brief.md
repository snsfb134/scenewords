# The Intern Extraction Brief

Use this brief to generate the full learning dataset for *The Intern*.

## Core Goal

- Build a scene-driven learning course from the full screenplay.
- Target roughly 1100 useful vocabulary items total, but do not force the exact number.
- Exclude obvious function words, overly basic verbs, speaker names, and noise.
- Recover OCR-broken words only when the intended word is obvious from the dialogue.
- The meaning must match the word as it is actually used in the scene.
- Examples must come from the real screenplay only.

## Structure

The course should be organized as:

- `course` -> `lessons` -> `wordItems` / `chunkItems` / `patternItems` / `contextCards`

### Lesson rules

- Each lesson should represent one scene or one tightly related scene block.
- Do not make lessons by arbitrary topic only.
- Keep lesson size flexible.
- Prefer `wordItems` per lesson in the 10 to 20 range.
- Do not exceed 20 words in a single learning set if it can be split naturally.
- If a scene has fewer useful words, keep it smaller.

### Item rules

- `wordItems`: the main memorization set.
- `chunkItems`: short phrases or sentence chunks that show real usage.
- `patternItems`: recurring grammar or sentence patterns from the scene.
- `contextCards`: scene summaries, turning points, or memory hooks.

## Output Format

Return one JSON object with this shape:

```json
{
  "courseSlug": "intern",
  "courseTitle": "The Intern",
  "visibility": "private",
  "lessons": [
    {
      "lessonSlug": "scene-slug",
      "lessonTitle": "Readable Lesson Title",
      "sceneName": "Optional scene name",
      "sourceType": "movie_script",
      "sourceUrl": "",
      "visibility": "private",
      "topic": "short topic summary",
      "rawScript": "exact screenplay excerpt for this lesson",
      "wordItems": [],
      "chunkItems": [],
      "patternItems": [],
      "contextCards": [],
      "recommendedGrouping": {
        "word": {
          "strategy": "flexible_sets",
          "recommendedGroupSize": 10
        },
        "chunk": {
          "strategy": "flexible_sets",
          "recommendedGroupSize": 8
        },
        "pattern": {
          "strategy": "single_set",
          "recommendedGroupSize": 4
        },
        "context": {
          "strategy": "lesson_pack"
        }
      }
    }
  ]
}
```

## Vocabulary Rules

For each `wordItem`:

- `text`: the actual headword or corrected OCR word
- `itemType`: `word`
- `meaningKo`: the meaning used in the scene
- `contextMeaningKo`: short meaning in this exact line
- `nuanceKo`: optional nuance or usage note
- `usageExamples`: one real line from the screenplay
- `importance`: 1 to 5
- `speakingUsefulness`: 1 to 5

### Filtering

Prefer:

- nouns
- adjectives
- adverbs
- useful phrasal verbs
- idioms
- conversation-heavy expressions

Avoid:

- basic verbs like `do`, `make`, `get`, `go`, `have`
- function words
- names
- filler lines

## Example Rules

- Use the actual dialogue line, not a rewritten example.
- If the line contains OCR noise, correct only the broken token if the intended word is obvious.
- Do not invent a different sentence.
- Do not add generic dictionary examples.

## Quality Rules

- Keep the concept scene-first, not word-list-first.
- Make the word set feel like something a learner can memorize from the scene.
- If a word is too basic, skip it even if it appears often.
- If a word is central to the scene, keep it even if it is not super rare.

## Recommended Lesson Philosophy

- Each lesson should feel like a compact study unit.
- The lesson title should describe the scene beat, not just the topic.
- The scene summary in `contextCards` should help recall the whole moment.
- `chunkItems` should connect the word list back to actual dialogue.

## Final Check

- `lessons` is required and should be fully populated.
- Every lesson should include `rawScript`.
- Every example should be grounded in the actual screenplay.
- The final dataset should be importable with the existing learning-data pipeline.
