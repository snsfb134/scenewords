"use client";

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';

export function LoginClient({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) return;

      router.push(nextPath as never);
      router.refresh();
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[var(--bg)]">
      <div className="mx-auto grid min-h-screen place-items-center px-6 py-10">
        <div className="card pad w-full max-w-[460px] rounded-[30px]">
          <div className="scene-logo">
            <div className="scene-mark">S</div>
            <div>
              <strong>SceneWords</strong>
              <small>다시 들리게 만드는 단어 학습</small>
            </div>
          </div>

          <h1 className="h1 mt-8">학습을 이어갈까요?</h1>
          <p className="body">로그인하면 내 콘텐츠, 레벨, 복습 큐를 이어서 볼 수 있습니다.</p>

          <form className="grid gap-3 mt-6" onSubmit={submit}>
            <input className="input" placeholder="이메일" value={email} onChange={(event) => setEmail(event.target.value)} />
            <input className="input" placeholder="비밀번호" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            <button className="btn primary block" disabled={loading} type="submit">{loading ? '로그인 중...' : '로그인'}</button>
            <button className="btn block" type="button">Google로 계속하기</button>
          </form>
        </div>
      </div>
    </main>
  );
}
