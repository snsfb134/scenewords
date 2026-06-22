import assert from 'node:assert/strict';
import test from 'node:test';

import { formatQuizFeedback } from '../lib/quiz-feedback';

test('quiz feedback copy is consistent', () => {
  assert.equal(formatQuizFeedback(true, 'answer'), '정답입니다.');
  assert.equal(formatQuizFeedback(false, 'answer'), '오답입니다. 정답은 answer.');
  assert.equal(formatQuizFeedback(false, '  '), '오답입니다.');
});

