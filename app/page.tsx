import Link from 'next/link';

export default function HomePage() {
  return (
    <main className="hero">
      <div className="hero-wrap">
        <nav className="hero-nav">
          <Link href="/" className="scene-logo">
            <span className="scene-mark">S</span>
            <span>
              <strong className="block text-sm font-semibold">SceneWords</strong>
              <small>콘텐츠 기반 영어 학습</small>
            </span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="#learning-method" className="btn ghost">
              학습 방식
            </Link>
            <Link href="/login" className="btn">
              로그인
            </Link>
            <Link href="/signup" className="btn primary">
              무료로 시작하기
            </Link>
          </div>
        </nav>

        <div className="hero-grid">
          <div>
            <span className="eyebrow">Words before the scene</span>
            <h1 className="h1" style={{ marginTop: 17, fontSize: '66px', lineHeight: 1.04 }}>
              장면을 보기 전에
              <br />
              단어가 먼저 들리게.
            </h1>
            <p className="lead">영화, 브이로그, 인터뷰를 보기 전 핵심 단어를 먼저 익히고, 같은 단어를 청크와 실제 장면 빈칸 속에서 반복해서 만납니다.</p>
            <div className="hero-actions">
              <Link href="/login" className="btn primary">
                오늘 학습 시작하기
              </Link>
              <a href="#sample-scene" className="btn">
                샘플 장면 보기
              </a>
            </div>
          </div>

          <div className="flow-showcase">
            <div className="showcase-head">
              <div>
                <span className="badge yellow">The Intern · Level 1</span>
                <h2 className="h2" style={{ marginTop: 10 }}>
                  단어 10개를 장면까지 연결
                </h2>
              </div>
              <span className="badge olive">3-Step Flow</span>
            </div>

            <HeroStep
              step="1"
              title="단어 학습"
              desc="핵심 단어를 먼저 익혀 빠르게 반응할 수 있게 만듭니다."
              badge="10개"
              tone="yellow"
            />
            <HeroStep
              step="2"
              title="청크 복습"
              desc="익힌 단어를 짧은 문장 빈칸에서 다시 확인해요."
              badge="10개"
              tone="blue"
            />
            <HeroStep
              step="3"
              title="장면 적용"
              desc="한 장면 안의 여러 빈칸을 순서대로 풀며 실제 맥락에 적용해요."
              badge="N개"
              tone="olive"
            />

            <div className="sample-scene" id="sample-scene" style={{ marginTop: 16 }}>
              <span className="badge olive">Opening Scene</span>
              <p style={{ fontSize: 22, lineHeight: 1.65, fontWeight: 800, marginTop: 16 }}>
                Ben: I&apos;ve been <span className="blank-mini">1</span> for 15 years, and I <span className="blank-mini">2</span> miss this place.
              </p>
              <div className="mini-stack">
                <div className="mini-choice ok">1번 빈칸 선택지: 정답 후보 · 오답 후보 · 유사 표현 · 다른 형태</div>
                <div className="mini-choice">2번 빈칸 선택지: 정답 후보 · 오답 후보 · 유사 표현 · 다른 형태</div>
              </div>
            </div>
          </div>
        </div>

        <div className="landing-bottom" id="learning-method">
          <div className="brand-tile">
            <h3>콘텐츠별 레벨</h3>
            <p>The Intern Level 1처럼 콘텐츠에 맞춘 단어 10개 단위로 시작합니다.</p>
          </div>
          <div className="brand-tile">
            <h3>빈칸 중심 학습</h3>
            <p>읽기 카드가 아니라 선택하고 반응하는 퀴즈 경험으로 설계합니다.</p>
          </div>
          <div className="brand-tile">
            <h3>장면 속 반복</h3>
            <p>같은 단어를 실제 대사 빈칸에서 다시 만나 기억을 고정합니다.</p>
          </div>
        </div>
      </div>
    </main>
  );
}

function HeroStep({
  step,
  title,
  desc,
  badge,
  tone,
}: {
  step: string;
  title: string;
  desc: string;
  badge: string;
  tone: 'yellow' | 'blue' | 'olive';
}) {
  return (
    <div className="flow-card">
      <div className="flow-num">{step}</div>
      <div>
        <h3>{title}</h3>
        <p>{desc}</p>
      </div>
      <span className={`badge ${tone}`}>{badge}</span>
    </div>
  );
}
