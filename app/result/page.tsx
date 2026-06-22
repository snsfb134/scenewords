import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLatestQuizSession } from '@/lib/content';
import { getContents } from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function ResultPage({
  searchParams,
}: {
  searchParams?: Promise<{ mode?: string; level?: string; contentSlug?: string }>;
}) {
  const resolvedSearchParams = (await (searchParams ?? Promise.resolve({}))) as {
    mode?: string;
    level?: string;
    contentSlug?: string;
  };
  const queryMode = resolvedSearchParams.mode === 'word' || resolvedSearchParams.mode === 'chunk' || resolvedSearchParams.mode === 'scene'
    ? resolvedSearchParams.mode
    : undefined;
  const queryLevel = Number.parseInt(resolvedSearchParams.level ?? '', 10);
  const requestedLevel = Number.isFinite(queryLevel) && queryLevel > 0 ? queryLevel : undefined;
  const requestedContentSlug = resolvedSearchParams.contentSlug?.trim() || undefined;
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const requestedContent = requestedContentSlug ? contents.find((content) => content.slug === requestedContentSlug) : null;
  const exactSession = requestedContent && requestedLevel
    ? await getLatestQuizSession({
        userId: user?.id,
        contentId: requestedContent.id,
        studyMode: queryMode,
        level: requestedLevel,
        completedOnly: true,
      })
    : null;
  const latestSession = exactSession ?? await getLatestQuizSession({ userId: user?.id, studyMode: queryMode, completedOnly: true });
  if (!user || !latestSession) {
    redirect('/sets');
  }

  const activeContent = contents.find((content) => content.slug === latestSession.contentSlug);
  if (!activeContent) {
    redirect('/sets');
  }

  const level = latestSession.level ?? 1;
  const totalCount = latestSession.totalCount ?? activeContent?.wordsPerLevel ?? 10;
  const wrongCount = latestSession.wrongCount ?? 0;
  const correctCount = latestSession.correctCount ?? 0;
  const sessionMode = queryMode ?? (latestSession.studyMode === 'chunk' || latestSession.studyMode === 'scene' ? latestSession.studyMode : 'word');
  const nextLevel = Math.min(level + 1, activeContent.totalLevels);
  const blankCount = totalCount;
  const averageResponseSeconds = latestSession.averageResponseSeconds ?? 0;
  const averageResponse = averageResponseSeconds > 0 ? `${Math.max(0, Math.min(30, averageResponseSeconds))}초` : '기록 없음';
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const missedItems = Array.from(new Map(latestSession.missedItems.map((item) => [item.id, item])).values());
  const missedCount = missedItems.length;
  const modeCopy = {
    word: {
      badge: '단어 복습 완료',
      title: '단어만 먼저 익혔어요.',
      body: `단어 ${totalCount}개를 먼저 풀었습니다. 이제 같은 레벨의 청크로 넘어가면 됩니다.`,
      nextBadge: '다음 추천',
      nextTitle: '청크 복습하기',
      nextBody: '방금 익힌 단어를 짧은 문장 안에서 다시 확인해 보세요.',
      nextHref: `/content/${activeContent.slug}/quiz/${level}?mode=chunk`,
      lowerTitle: '단어 결과',
      lowerBody: '단어 모드에서 맞힌 항목과 다시 볼 항목을 정리합니다.',
      missedBadge: '단어 오답',
      previewLines: ['청크로 이어서 복습해요', '문장 안에서 단어를 다시 봐요', '다음에는 장면으로 넘어가요'],
    },
    chunk: {
      badge: '청크 복습 완료',
      title: '청크만 복습했어요.',
      body: `청크 ${totalCount}개를 풀었습니다. 이제 같은 레벨의 장면 적용으로 넘어가면 됩니다.`,
      nextBadge: '다음 추천',
      nextTitle: '장면 적용하기',
      nextBody: '장면 빈칸 안에서 같은 표현이 어떻게 쓰이는지 확인해 보세요.',
      nextHref: `/content/${activeContent.slug}/quiz/${level}?mode=scene`,
      lowerTitle: '청크 결과',
      lowerBody: '청크 모드에서 문맥 연결과 다시 볼 항목을 정리합니다.',
      missedBadge: '청크 오답',
      previewLines: ['장면으로 이어서 복습해요', '실제 대사 흐름을 확인해요', '다음은 빈칸 적용 단계예요'],
    },
    scene: {
      badge: '장면 적용 완료',
      title: '장면 빈칸까지 완료했어요.',
      body: `장면 빈칸 ${blankCount}개를 순서대로 복습했습니다. 이제 다음 레벨 미리보기를 볼 수 있어요.`,
      nextBadge: '다음 추천',
      nextTitle: `Level ${nextLevel} 미리보기`,
      nextBody: '이번 레벨을 끝냈다면 다음 레벨의 흐름을 미리 확인해 보세요.',
      nextHref: `/content/${activeContent.slug}?level=${nextLevel}`,
      lowerTitle: '장면 빈칸 결과',
      lowerBody: '장면 모드에서 풀었던 빈칸과 다시 볼 항목을 정리합니다.',
      missedBadge: '빈칸 오답',
      previewLines: ['다음 레벨을 미리 봐요', '청크와 단어가 이어집니다', '레벨을 넘기기 전 흐름만 확인해요'],
    },
  }[sessionMode];

  return (
    <main className="result-page">
      <div className="result-wrap">
        <div className="result-hero">
          <div className="score-card">
            <div>
              <span className="badge yellow">{modeCopy.badge}</span>
              <h1>{modeCopy.title}</h1>
              <p>
                {modeCopy.body}
                틀린 항목은 자동으로 복습 큐에 들어갑니다.
              </p>
            </div>
          </div>

          <aside className="next-card">
            <div>
              <span className="badge olive">{modeCopy.nextBadge}</span>
              <h2 className="h2" style={{ fontSize: 38, marginTop: 16 }}>{modeCopy.nextTitle}</h2>
              <p className="body" style={{ fontSize: 18, lineHeight: 1.7 }}>
                {modeCopy.nextBody}
              </p>
            </div>
            <div className="scene-result-actions">
              <Link href="/review" className="btn primary block">
                복습 시작하기
              </Link>
              <Link href={modeCopy.nextHref as never} className="btn block">
                {modeCopy.nextTitle}
              </Link>
            </div>
          </aside>
        </div>

        <div className="metric-grid">
          <div className="metric">
            <span>정답률</span>
            <strong>{accuracy}%</strong>
          </div>
          <div className="metric">
            <span>평균 반응</span>
            <strong>{averageResponse}</strong>
          </div>
          <div className="metric">
            <span>복습 추가</span>
            <strong>{missedCount}개</strong>
          </div>
          <div className="metric">
            <span>완료 빈칸</span>
            <strong>{blankCount}개</strong>
          </div>
        </div>

        <div className="result-lower">
          <div className="card pad">
            <h2 className="h2">다시 볼 항목</h2>
            <p className="body">오답, 시간 초과, 모르겠어요로 기록된 항목입니다.</p>
            <div className="missed-list" style={{ marginTop: 14 }}>
              {missedItems.length > 0 ? (
                missedItems.slice(0, 3).map((item, index) => (
                  <div key={item.id} className="missed-card">
                    <strong>{item.word}</strong>
                    <span className={`badge ${index === 0 ? 'blue' : index === 1 ? 'olive' : 'yellow'}`}>
                      {modeCopy.missedBadge}
                    </span>
                  </div>
                ))
              ) : (
                <div className="missed-card">
                  <strong>복습할 항목이 없습니다</strong>
                  <span className="badge olive">완료</span>
                </div>
              )}
            </div>
          </div>

          <div className="card pad">
            <h2 className="h2">{modeCopy.lowerTitle}</h2>
            <p className="body">{modeCopy.lowerBody}</p>
            <div className="scene-blank-preview">
              {modeCopy.previewLines.map((line, index) => (
                <div key={line} className="scene-preview-line">
                  {index + 1} · {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
