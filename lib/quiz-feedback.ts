export function formatQuizFeedback(isCorrect: boolean, correctAnswerText: string) {
  const normalizedAnswer = correctAnswerText.trim();

  if (isCorrect) {
    return '정답입니다.';
  }

  return normalizedAnswer.length > 0 ? `오답입니다. 정답은 ${normalizedAnswer}.` : '오답입니다.';
}
