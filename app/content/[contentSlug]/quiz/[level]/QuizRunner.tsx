"use client";

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import { getProgressTone } from '@/lib/progress-tone';
import { buildSceneTranslationHint } from '@/lib/scene-translation';
import { formatQuizFeedback } from '@/lib/quiz-feedback';

type QuizChoice = {
  id: string;
  choiceText: string;
  isCorrect: boolean;
};

type QuizWord = {
  id: string;
  word: string;
  meaningKo: string;
  contextMeaningKo?: string | null;
  sceneKo?: string | null;
  originalLine?: string | null;
  promptSentenceEn?: string | null;
  type: string;
  ipa?: string | null;
  pronunciationKo?: string | null;
  partOfSpeech?: string | null;
  exampleEn?: string;
  exampleKo?: string;
  choices: QuizChoice[];
};

type QuizMode = 'word' | 'chunk' | 'scene';

type QuizRunnerProps = {
  contentId: string;
  contentSlug: string;
  contentTitle: string;
  level: number;
  totalLevels: number;
  words: QuizWord[];
  mode: QuizMode;
  timerSeconds?: number;
};

type FeedbackState = {
  tone: 'ok' | 'no';
  text: string;
};

const LETTERS = ['A', 'B', 'C', 'D'] as const;
type QuizSubmitResult = {
  persisted: boolean;
  isCorrect: boolean;
  correctChoiceId: string | null;
  correctChoiceText: string | null;
  correctChoiceIds: string[];
  sessionCompleted: boolean;
  totalCount: number;
  correctSolvedCount: number;
  nextLevel: number;
};

async function submitQuizAnswerRequest(payload: {
  contentId: string;
  level: number;
  studyMode: QuizMode;
  vocabularyItemId: string;
  selectedChoiceId: string | null;
  choices: QuizChoice[];
}) {
  const response = await fetch('/api/quiz/answer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error('quiz_submit_failed');
  }

  return (await response.json()) as QuizSubmitResult;
}

function MockupChoiceButton({
  letter,
  selected,
  children,
  onClick,
  disabled,
}: {
  letter: string;
  selected?: boolean;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={`choice${selected ? ' selected' : ''}`} onClick={onClick} disabled={disabled}>
      <span className="letter">{letter}</span>
      {children}
    </button>
  );
}

function MockupSecondaryButton({
  className,
  children,
  onClick,
  disabled,
}: {
  className: string;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button type="button" className={className} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}

function MockupQuizShell({
  contentSlug,
  badge,
  badgeClass,
  title,
  subtitle,
  panel,
  aside,
}: {
  contentSlug: string;
  badge: string;
  badgeClass: 'yellow' | 'blue' | 'olive';
  title: string;
  subtitle: string;
  panel: ReactNode;
  aside: ReactNode;
}) {
  return (
    <div className="quiz-shell">
      <header className="quiz-top">
        <div className="quiz-top-left">
          <Link href={`/content/${contentSlug}` as never} className="quiz-back" aria-label="뒤로 가기">
            ←
          </Link>
          <div>
            <strong>{title}</strong>
            <small className="block text-xs text-muted">{subtitle}</small>
          </div>
        </div>
        <span className={`badge ${badgeClass}`}>{badge}</span>
      </header>

      <main className="quiz-main">
        {panel}
        {aside}
      </main>
    </div>
  );
}

function MockupWordQuiz({
  contentId,
  quizWordId,
  word,
  choices,
  mode,
  contentSlug,
  level,
  contentTitle,
  totalCount,
  timerSeconds = 10,
}: {
  contentId: string;
  quizWordId: string;
  word: QuizWord;
  choices: QuizChoice[];
  mode: QuizMode;
  contentSlug: string;
  level: number;
  contentTitle: string;
  totalCount: number;
  timerSeconds?: number;
  }) {
  const router = useRouter();
  const nextRoute = `/result?mode=${mode}&contentSlug=${contentSlug}&level=${level}`;
  const handleFinish = async (selectedChoiceId: string | null) => {
    try {
      await submitQuizAnswerRequest({
        contentId,
        level,
        studyMode: mode,
        vocabularyItemId: quizWordId,
        selectedChoiceId,
        choices,
      });
    } finally {
      router.replace(nextRoute as never);
    }
  };

  return (
    <MockupQuizShell
      contentSlug={contentSlug}
      badge={`${Math.min(5, Math.max(totalCount, 1))} / ${Math.max(totalCount, 1)}`}
      badgeClass="yellow"
      title="단어 퀴즈"
      subtitle={`${contentTitle} · Level ${level}`}
      panel={
        <section className="quiz-panel">
          <div className="quiz-toast ok">정답입니다.</div>
          <div className="quiz-word">{word.word}</div>
          <p className="quiz-hint">가장 알맞은 뜻을 선택하세요.</p>
          <div className="choice-grid">
            {choices.slice(0, 4).map((choice, index) => (
              <MockupChoiceButton
                key={choice.id}
                letter={LETTERS[index] ?? String.fromCharCode(65 + index)}
                selected={choice.isCorrect}
                onClick={() => void handleFinish(choice.id)}
              >
                {choice.choiceText}
              </MockupChoiceButton>
            ))}
          </div>
          <div className="quiz-secondary-actions">
            <MockupSecondaryButton className="btn soft quiz-secondary-button" onClick={() => void handleFinish(null)}>
              건너뛰기
            </MockupSecondaryButton>
            <MockupSecondaryButton className="btn danger quiz-secondary-button" onClick={() => void handleFinish(null)}>
              모르겠어요
            </MockupSecondaryButton>
          </div>
        </section>
      }
      aside={
        <aside className="quiz-side">
          <div className="timer-card">
            <strong>남은 시간</strong>
            <div className="timer-ring">
              <span>{String(Math.max(1, Math.round(timerSeconds))).padStart(2, '0')}</span>
            </div>
            <p className="small-note">시간 초과 시 오답 계열로 기록됩니다.</p>
          </div>
          <div className="timer-card">
            <span className="badge yellow">Word</span>
            <h3>단어 {Math.max(totalCount, 1)}개 중 {Math.min(5, Math.max(totalCount, 1))}번째</h3>
            <div className="bar">
              <i style={{ width: `${Math.round((Math.min(5, Math.max(totalCount, 1)) / Math.max(totalCount, 1)) * 100)}%` }} />
            </div>
          </div>
        </aside>
      }
    />
  );
}

function MockupChunkQuiz({
  contentId,
  quizWordId,
  word,
  choices,
  mode,
  contentSlug,
  level,
  contentTitle,
  totalCount,
  timerSeconds = 10,
}: {
  contentId: string;
  quizWordId: string;
  word: QuizWord;
  choices: QuizChoice[];
  mode: QuizMode;
  contentSlug: string;
  level: number;
  contentTitle: string;
  totalCount: number;
  timerSeconds?: number;
  }) {
  const router = useRouter();
  const nextRoute = `/result?mode=${mode}&contentSlug=${contentSlug}&level=${level}`;
  const handleFinish = async (selectedChoiceId: string | null) => {
    try {
      await submitQuizAnswerRequest({
        contentId,
        level,
        studyMode: mode,
        vocabularyItemId: quizWordId,
        selectedChoiceId,
        choices,
      });
    } finally {
      router.replace(nextRoute as never);
    }
  };

  return (
    <MockupQuizShell
      contentSlug={contentSlug}
      badge={`${Math.min(6, Math.max(totalCount, 1))} / ${Math.max(totalCount, 1)}`}
      badgeClass="blue"
      title="청크 복습"
      subtitle={`${contentTitle} · Level ${level}`}
      panel={
        <section className="quiz-panel">
          <div className="quiz-toast no">오답입니다.</div>
          <div className="quiz-sentence">{word.exampleEn ? renderBlankedSentence(word.exampleEn, word.word) : <>예문을 불러오는 중입니다.</>}</div>
          <p className="quiz-hint">장면 해석을 보고 빈칸에 들어갈 영어 단어를 고르세요.</p>
          <div className="choice-grid">
            {choices.slice(0, 4).map((choice, index) => (
              <MockupChoiceButton
                key={choice.id}
                letter={LETTERS[index] ?? String.fromCharCode(65 + index)}
                selected={choice.isCorrect}
                onClick={() => void handleFinish(choice.id)}
              >
                {choice.choiceText}
              </MockupChoiceButton>
            ))}
          </div>
          <div className="quiz-secondary-actions">
            <MockupSecondaryButton className="btn soft quiz-secondary-button" onClick={() => void handleFinish(null)}>
              건너뛰기
            </MockupSecondaryButton>
            <MockupSecondaryButton className="btn danger quiz-secondary-button" onClick={() => void handleFinish(null)}>
              모르겠어요
            </MockupSecondaryButton>
          </div>
        </section>
      }
      aside={
        <aside className="quiz-side">
          <div className="timer-card">
            <strong>남은 시간</strong>
            <div className="timer-ring">
              <span>{String(Math.max(1, Math.round(timerSeconds))).padStart(2, '0')}</span>
            </div>
          </div>
          <div className="timer-card">
            <span className="badge blue">Chunk</span>
            <h3>청크 {Math.max(totalCount, 1)}개 중 {Math.min(6, Math.max(totalCount, 1))}번째</h3>
            <div className="bar">
              <i style={{ width: `${Math.round((Math.min(6, Math.max(totalCount, 1)) / Math.max(totalCount, 1)) * 100)}%` }} />
            </div>
            <p className="small-note">틀린 청크는 복습 큐에 추가됩니다.</p>
          </div>
        </aside>
      }
    />
  );
}

function MockupSceneQuiz({
  contentId,
  quizWordId,
  word,
  choices,
  mode,
  contentSlug,
  level,
  contentTitle,
  totalCount,
  timerSeconds = 10,
}: {
  contentId: string;
  quizWordId: string;
  word: QuizWord;
  choices: QuizChoice[];
  mode: QuizMode;
  contentSlug: string;
  level: number;
  contentTitle: string;
  totalCount: number;
  timerSeconds?: number;
  }) {
  const router = useRouter();
  const nextRoute = `/result?mode=${mode}&contentSlug=${contentSlug}&level=${level}`;
  const handleFinish = async (selectedChoiceId: string | null) => {
    try {
      await submitQuizAnswerRequest({
        contentId,
        level,
        studyMode: mode,
        vocabularyItemId: quizWordId,
        selectedChoiceId,
        choices,
      });
    } finally {
      router.replace(nextRoute as never);
    }
  };

  return (
    <MockupQuizShell
      contentSlug={contentSlug}
      badge={`빈칸 1 / ${Math.max(totalCount, 1)}`}
      badgeClass="olive"
      title="장면 적용"
      subtitle={`${contentTitle} · Level ${level}`}
      panel={
        <section className="quiz-panel">
          <div className="quiz-toast ok">정답입니다.</div>
          <div className="scene-script">
            <span className="badge olive">장면 설명</span>
            <p className="body" style={{ margin: '12px 0 0' }}>
              {word.contextMeaningKo || word.meaningKo} 문맥에서 현재 빈칸에 가장 자연스러운 단어를 고르세요.
            </p>
            <p className="quiz-sentence" style={{ margin: '24px 0 0', textAlign: 'left', fontSize: '30px' }}>
              {word.exampleEn ? renderBlankedSentence(word.exampleEn, word.word) : <>장면 예문을 불러오는 중입니다.</>}
            </p>
          </div>
          <p className="quiz-hint">현재는 1번 빈칸을 풀고 있습니다. 정답 단어 목록은 미리 보여주지 않고, 현재 빈칸의 선택지만 제공합니다.</p>
          <div className="choice-grid">
            {choices.slice(0, 4).map((choice, index) => (
              <MockupChoiceButton
                key={choice.id}
                letter={LETTERS[index] ?? String.fromCharCode(65 + index)}
                selected={choice.isCorrect}
                onClick={() => void handleFinish(choice.id)}
              >
                {choice.choiceText}
              </MockupChoiceButton>
            ))}
          </div>
          <div className="quiz-secondary-actions">
            <MockupSecondaryButton className="btn soft quiz-secondary-button" onClick={() => void handleFinish(null)}>
              현재 빈칸 건너뛰기
            </MockupSecondaryButton>
            <MockupSecondaryButton className="btn danger quiz-secondary-button" onClick={() => void handleFinish(null)}>
              모르겠어요
            </MockupSecondaryButton>
          </div>
        </section>
      }
      aside={
        <aside className="quiz-side">
          <div className="timer-card">
            <strong>남은 시간</strong>
            <div className="timer-ring">
              <span>{String(Math.max(1, Math.round(timerSeconds))).padStart(2, '0')}</span>
            </div>
            <p className="small-note">시간 초과 시 현재 빈칸만 오답으로 기록됩니다.</p>
          </div>
          <div className="timer-card">
            <span className="badge olive">빈칸 진행 상태</span>
            <h3>{contentTitle} · Level {level}</h3>
            <p className="small-note">현재 빈칸만 보여주고 다음 정답은 미리 스포하지 않습니다.</p>
            <div className="review-list">
              <div className="review-row">
                <strong>현재 빈칸</strong>
                <span className="badge yellow">진행</span>
                <span>1</span>
              </div>
              <div className="review-row">
                <strong>다음 빈칸</strong>
                <span className="badge blue">대기</span>
                <span>2</span>
              </div>
              <div className="review-row">
                <strong>다음 빈칸</strong>
                <span className="badge blue">대기</span>
                <span>3</span>
              </div>
              <div className="review-row">
                <strong>다음 빈칸</strong>
                <span className="badge blue">대기</span>
                <span>4</span>
              </div>
            </div>
          </div>
          <div className="timer-card">
            <span className="badge olive">선택지 규칙</span>
            <p className="small-note">각 빈칸마다 서로 다른 헷갈림 후보군이 바뀝니다.</p>
          </div>
        </aside>
      }
    />
  );
}

const EMPTY_QUIZ_WORD: QuizWord = {
  id: 'fallback-empty',
  word: '학습 데이터 없음',
  meaningKo: '불러올 단어가 없습니다.',
  type: 'word',
  exampleEn: '',
  exampleKo: '',
  choices: [
    { id: 'fallback-empty-a', choiceText: '보기 준비 중', isCorrect: false },
    { id: 'fallback-empty-b', choiceText: '정답 대기', isCorrect: true },
    { id: 'fallback-empty-c', choiceText: '다른 뜻', isCorrect: false },
    { id: 'fallback-empty-d', choiceText: '비슷한 표현', isCorrect: false },
  ],
};

const EMPTY_WORD_CHOICES: QuizChoice[] = [
  { id: 'fallback-meaning-a', choiceText: '보기 준비 중', isCorrect: false },
  { id: 'fallback-meaning-b', choiceText: '정답 대기', isCorrect: true },
  { id: 'fallback-meaning-c', choiceText: '다른 뜻', isCorrect: false },
  { id: 'fallback-meaning-d', choiceText: '비슷한 표현', isCorrect: false },
];

const EMPTY_CHUNK_CHOICES: QuizChoice[] = [
  { id: 'fallback-chunk-a', choiceText: '보기 준비 중', isCorrect: false },
  { id: 'fallback-chunk-b', choiceText: '정답 대기', isCorrect: true },
  { id: 'fallback-chunk-c', choiceText: '다른 형태', isCorrect: false },
  { id: 'fallback-chunk-d', choiceText: '비슷한 표현', isCorrect: false },
];

const EMPTY_SCENE_CHOICES: QuizChoice[] = [
  { id: 'fallback-scene-a', choiceText: '보기 준비 중', isCorrect: false },
  { id: 'fallback-scene-b', choiceText: '정답 대기', isCorrect: true },
  { id: 'fallback-scene-c', choiceText: '다른 뜻', isCorrect: false },
  { id: 'fallback-scene-d', choiceText: '비슷한 표현', isCorrect: false },
];

function chooseFallbackChoices(mode: QuizMode) {
  if (mode === 'chunk') return EMPTY_CHUNK_CHOICES;
  if (mode === 'scene') return EMPTY_SCENE_CHOICES;
  return EMPTY_WORD_CHOICES;
}

function fillChoices(choices: QuizChoice[], mode: QuizMode) {
  const base = choices.slice(0, 4);
  if (base.length >= 4) return base;

  const fallback = chooseFallbackChoices(mode).filter((choice) => !base.some((existing) => existing.id === choice.id));
  return [...base, ...fallback].slice(0, 4);
}

function renderBlankedSentence(sentence: string, target: string) {
  const source = sentence.trim();
  const needle = target.trim();
  if (!source || !needle) return source;

  const index = source.toLowerCase().indexOf(needle.toLowerCase());
  if (index < 0) return source;

  return (
    <>
      {source.slice(0, index)}
      <span className="blank current">______</span>
      {source.slice(index + needle.length)}
    </>
  );
}

function buildPromptSentence(item: QuizWord, mode: QuizMode) {
  const sentence = item.promptSentenceEn?.trim() || item.originalLine?.trim() || item.exampleEn?.trim();
  if (mode === 'chunk') {
    if (sentence) {
      return renderBlankedSentence(sentence, item.word);
    }

    return (
      <>
        빈칸 예문을 불러오는 중입니다.
      </>
    );
  }

  if (mode === 'scene') {
    if (sentence) {
      return renderBlankedSentence(sentence, item.word);
    }

    return (
      <>
        장면 예문을 불러오는 중입니다.
      </>
    );
  }

  return item.word?.toLowerCase() || '단어를 불러오는 중입니다.';
}

function GenericQuizShell({ contentId, contentSlug, contentTitle, level, words, mode, timerSeconds }: QuizRunnerProps) {
  const router = useRouter();
  const safeWords = useMemo(() => (words.length > 0 ? words : [EMPTY_QUIZ_WORD]), [words]);
  const initialIndex = 0;
  const initialSeconds = Math.max(5, Math.min(30, Math.round(timerSeconds ?? 10)));
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const advanceTimerRef = useRef<number | null>(null);

  const currentWord = safeWords[currentIndex] ?? safeWords[0] ?? EMPTY_QUIZ_WORD;
  const totalCount = safeWords.length;
  const promptChoices = useMemo(
    () => fillChoices(currentWord.choices?.length ? currentWord.choices : chooseFallbackChoices(mode), mode),
    [currentWord, mode],
  );
  const translationHint = (currentWord.sceneKo?.trim() || buildSceneTranslationHint(currentWord)).trim();
  const progressLabel = mode === 'scene' ? `빈칸 ${Math.min(currentIndex + 1, totalCount)} / ${Math.max(totalCount, 1)}` : `${Math.min(currentIndex + 1, totalCount)} / ${Math.max(totalCount, 1)}`;
  const currentProgress = Math.round(((Math.min(currentIndex + 1, totalCount)) / Math.max(totalCount, 1)) * 100);
  const timeProgress = Math.round((secondsLeft / initialSeconds) * 100);
  const timerValue = String(secondsLeft).padStart(2, '0');
  const timerTone = getProgressTone(timeProgress);

  const goNext = useCallback(() => {
    const isLastQuestion = currentIndex >= totalCount - 1;
    if (isLastQuestion) {
      router.replace(`/result?mode=${mode}` as never);
      return;
    }

    setCurrentIndex((value) => value + 1);
  }, [currentIndex, mode, router, totalCount]);

  const submitAnswer = useCallback(
    async (selectedChoiceIdValue: string | null) => {
      if (!currentWord || isSubmitting) return;

      setIsSubmitting(true);
      setSelectedChoiceId(selectedChoiceIdValue);
      const correctChoice = promptChoices.find((choice) => choice.isCorrect) ?? null;
      const correctChoiceText = (correctChoice?.choiceText ?? currentWord.word).trim().toLowerCase();

      try {
        const response = await submitQuizAnswerRequest({
        contentId,
        level,
        studyMode: mode,
        vocabularyItemId: currentWord.id,
        selectedChoiceId: selectedChoiceIdValue,
        choices: promptChoices,
        });
        setFeedback({ tone: response.isCorrect ? 'ok' : 'no', text: formatQuizFeedback(response.isCorrect, correctChoiceText) });

        advanceTimerRef.current = window.setTimeout(() => {
          setIsSubmitting(false);
          if (response.sessionCompleted) {
            router.replace(`/result?mode=${mode}` as never);
            return;
          }
          goNext();
        }, 850);
      } catch {
        const isCorrect = Boolean(correctChoice && selectedChoiceIdValue === correctChoice.id);
        setFeedback({ tone: isCorrect ? 'ok' : 'no', text: formatQuizFeedback(isCorrect, correctChoiceText) });

        advanceTimerRef.current = window.setTimeout(() => {
          setIsSubmitting(false);
          goNext();
        }, 850);
      }
    },
    [contentId, currentWord, goNext, isSubmitting, level, mode, promptChoices, router],
  );

  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        window.clearTimeout(advanceTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setSecondsLeft(initialSeconds);
    setSelectedChoiceId(null);
    setFeedback(null);
    setIsSubmitting(false);
    if (advanceTimerRef.current) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
  }, [currentIndex, currentWord.id, initialSeconds]);

  useEffect(() => {
    if (feedback || isSubmitting) return;
    if (secondsLeft <= 0) return;

    const timeoutId = window.setTimeout(() => {
      setSecondsLeft((value) => {
        if (value <= 1) {
          window.setTimeout(() => void submitAnswer(null), 0);
          return 0;
        }
        return value - 1;
      });
    }, 1000);

    return () => window.clearTimeout(timeoutId);
  }, [secondsLeft, feedback, isSubmitting, submitAnswer]);

  const onChoose = (choiceId: string) => {
    if (feedback || isSubmitting) return;
    void submitAnswer(choiceId);
  };

  const onSkip = () => {
    if (feedback || isSubmitting) return;
    void submitAnswer(null);
  };

  const renderChoiceButton = (choice: QuizChoice, index: number) => {
    const isSelected = selectedChoiceId === choice.id;
    return (
      <button key={choice.id} type="button" className={`choice${isSelected ? ' selected' : ''}`} onClick={() => onChoose(choice.id)} disabled={isSubmitting || Boolean(feedback)}>
        <span className="letter">{LETTERS[index] ?? String.fromCharCode(65 + index)}</span>
        {choice.choiceText.toLowerCase()}
      </button>
    );
  };

  if (mode === 'chunk') {
    return (
      <div className="quiz-shell">
        <header className="quiz-top">
          <div className="quiz-top-left">
            <Link href={`/content/${contentSlug}?level=${level}` as never} className="quiz-back" aria-label="뒤로 가기">
              ←
            </Link>
            <div>
              <strong>청크 복습</strong>
              <small className="block text-xs text-muted">{contentTitle} · Level {level}</small>
            </div>
          </div>
          <span className="badge blue">{progressLabel}</span>
        </header>
        <main className="quiz-main">
          <section className="quiz-panel">
            {feedback ? <div className={`quiz-toast ${feedback.tone === 'no' ? 'no' : ''}`.trim()}>{feedback.text}</div> : null}
            <div className="scene-script">
              <span className="badge blue">문장 설명</span>
              <p className="body" style={{ margin: '12px 0 0', fontSize: 16, color: '#6b665d' }}>
                문장 해석: {translationHint}
              </p>
              <p className="quiz-sentence" style={{ margin: '24px 0 0', textAlign: 'left', fontSize: '30px' }}>
                {buildPromptSentence(currentWord, mode)}
              </p>
            </div>
            <p className="quiz-hint">문장 해석을 보고 빈칸에 들어갈 영어 단어를 고르세요.</p>
            <div className="choice-grid">{promptChoices.map(renderChoiceButton)}</div>
            <div className="quiz-secondary-actions">
              <button className="btn soft quiz-secondary-button" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
                건너뛰기
              </button>
              <button className="btn danger quiz-secondary-button" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
                모르겠어요
              </button>
            </div>
          </section>
          <aside className="quiz-side">
            <div className="timer-card">
              <strong>남은 시간</strong>
              <div className="timer-ring" style={{ background: `conic-gradient(${timerTone.fill} 0 ${timeProgress}%, ${timerTone.track} ${timeProgress}% 100%)` }}>
                <span>{timerValue}</span>
              </div>
              <div className="scene-bar" style={{ marginTop: 14 }}>
                <i style={{ width: `${timeProgress}%`, background: `linear-gradient(90deg, ${timerTone.fill}, ${timerTone.fill})` }} />
              </div>
            </div>
            <div className="timer-card">
              <span className="badge blue">Chunk</span>
              <h3>{totalCount}개 중 {Math.min(currentIndex + 1, totalCount)}번째</h3>
              <div className="bar"><i style={{ width: `${currentProgress}%`, background: `linear-gradient(90deg, ${timerTone.fill}, #d8c45f)` }} /></div>
              <p className="small-note">틀린 청크는 복습 큐에 추가됩니다.</p>
            </div>
          </aside>
        </main>
      </div>
    );
  }

  if (mode === 'scene') {
    return (
      <div className="quiz-shell">
        <header className="quiz-top">
          <div className="quiz-top-left">
            <Link href={`/content/${contentSlug}?level=${level}` as never} className="quiz-back" aria-label="뒤로 가기">
              ←
            </Link>
          <div>
            <strong>장면 적용</strong>
            <small className="block text-xs text-muted">{contentTitle} · Level {level}</small>
          </div>
        </div>
        <span className="badge olive">{progressLabel}</span>
        </header>
        <main className="quiz-main">
          <section className="quiz-panel">
            {feedback ? <div className={`quiz-toast ${feedback.tone === 'no' ? 'no' : ''}`.trim()}>{feedback.text}</div> : null}
            <div className="scene-script">
              <span className="badge olive">장면 설명</span>
              <p className="body" style={{ margin: '12px 0 0', fontSize: 16, color: '#6b665d' }}>
                문장 해석: {translationHint}
              </p>
              <p className="quiz-sentence" style={{ margin: '24px 0 0', textAlign: 'left', fontSize: '30px' }}>
                {buildPromptSentence(currentWord, mode)}
              </p>
            </div>
            <p className="quiz-hint">현재는 1번 빈칸을 풀고 있습니다. 정답 단어 목록은 미리 보여주지 않고, 현재 빈칸의 선택지만 제공합니다.</p>
            <div className="choice-grid">{promptChoices.map(renderChoiceButton)}</div>
            <div className="quiz-secondary-actions">
              <button className="btn soft" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
                현재 빈칸 건너뛰기
              </button>
              <button className="btn danger" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
                모르겠어요
              </button>
            </div>
          </section>
          <aside className="quiz-side">
            <div className="timer-card">
              <strong>남은 시간</strong>
              <div className="timer-ring" style={{ background: `conic-gradient(${timerTone.fill} 0 ${timeProgress}%, ${timerTone.track} ${timeProgress}% 100%)` }}>
                <span>{timerValue}</span>
              </div>
              <div className="scene-bar" style={{ marginTop: 14 }}>
                <i style={{ width: `${timeProgress}%`, background: `linear-gradient(90deg, ${timerTone.fill}, ${timerTone.fill})` }} />
              </div>
              <p className="small-note">시간 초과 시 현재 빈칸만 오답으로 기록됩니다.</p>
            </div>
            <div className="timer-card">
              <span className="badge olive">빈칸 진행 상태</span>
              <h3>{contentTitle} · Level {level}</h3>
            <p className="small-note">현재 빈칸만 보여주고 다음 정답은 미리 스포하지 않습니다.</p>
              <div className="review-list">
                <div className="review-row"><strong>현재 빈칸</strong><span className="badge yellow">진행</span><span>1</span></div>
                <div className="review-row"><strong>다음 빈칸</strong><span className="badge blue">대기</span><span>2</span></div>
                <div className="review-row"><strong>다음 빈칸</strong><span className="badge blue">대기</span><span>3</span></div>
                <div className="review-row"><strong>다음 빈칸</strong><span className="badge blue">대기</span><span>4</span></div>
              </div>
            </div>
            <div className="timer-card">
              <span className="badge olive">선택지 규칙</span>
              <p className="small-note">각 빈칸마다 서로 다른 헷갈림 후보군이 바뀝니다.</p>
            </div>
          </aside>
        </main>
      </div>
    );
  }

  return (
    <div className="quiz-shell">
      <header className="quiz-top">
        <div className="quiz-top-left">
          <Link href={`/content/${contentSlug}?level=${level}` as never} className="quiz-back" aria-label="뒤로 가기">
            ←
          </Link>
          <div>
            <strong>단어 학습</strong>
            <small className="block text-xs text-muted">{contentTitle} · Level {level}</small>
          </div>
        </div>
        <span className="badge yellow">{progressLabel}</span>
      </header>
      <main className="quiz-main">
        <section className="quiz-panel">
          {feedback ? <div className={`quiz-toast ${feedback.tone === 'no' ? 'no' : ''}`.trim()}>{feedback.text}</div> : null}
          <div className="quiz-word">{buildPromptSentence(currentWord, mode)}</div>
          <p className="quiz-hint">가장 알맞은 뜻을 선택하세요.</p>
          <div className="choice-grid">{promptChoices.map(renderChoiceButton)}</div>
          <div className="quiz-secondary-actions">
            <button className="btn soft" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
              건너뛰기
            </button>
            <button className="btn danger" type="button" onClick={onSkip} disabled={isSubmitting || Boolean(feedback)}>
              모르겠어요
            </button>
          </div>
        </section>
        <aside className="quiz-side">
          <div className="timer-card">
            <strong>남은 시간</strong>
            <div className="timer-ring" style={{ background: `conic-gradient(${timerTone.fill} 0 ${timeProgress}%, ${timerTone.track} ${timeProgress}% 100%)` }}>
              <span>{timerValue}</span>
            </div>
            <div className="scene-bar" style={{ marginTop: 14 }}>
              <i style={{ width: `${timeProgress}%`, background: `linear-gradient(90deg, ${timerTone.fill}, ${timerTone.fill})` }} />
            </div>
            <p className="small-note">시간 초과 시 오답 계열로 기록됩니다.</p>
          </div>
          <div className="timer-card">
            <span className="badge yellow">Word</span>
            <h3>{totalCount}개 중 {Math.min(currentIndex + 1, totalCount)}번째</h3>
            <div className="bar"><i style={{ width: `${currentProgress}%`, background: `linear-gradient(90deg, ${timerTone.fill}, #d8c45f)` }} /></div>
          </div>
        </aside>
      </main>
    </div>
  );
}

export default function QuizRunner(props: QuizRunnerProps) {
  return <GenericQuizShell {...props} />;
}
