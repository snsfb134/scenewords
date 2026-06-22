"use client";

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { USER_SETTINGS_COOKIE, normalizeUserSettings, type UserSettings } from '@/lib/user-settings';

type SettingsPanelProps = {
  initialSettings: UserSettings;
};

function writeSettingsCookie(settings: UserSettings) {
  const encoded = encodeURIComponent(JSON.stringify(settings));
  document.cookie = `${USER_SETTINGS_COOKIE}=${encoded}; path=/; max-age=${60 * 60 * 24 * 365}`;
}

export function SettingsPanel({ initialSettings }: SettingsPanelProps) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialSettings.displayName);
  const [quizTimerSeconds, setQuizTimerSeconds] = useState(String(initialSettings.quizTimerSeconds));
  const [reviewAutoOpen, setReviewAutoOpen] = useState(initialSettings.reviewAutoOpen);
  const [voiceEnabled, setVoiceEnabled] = useState(initialSettings.voiceEnabled);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const preview = useMemo(
    () =>
      normalizeUserSettings({
        displayName,
        quizTimerSeconds: Number(quizTimerSeconds),
        reviewAutoOpen,
        voiceEnabled,
      }),
    [displayName, quizTimerSeconds, reviewAutoOpen, voiceEnabled],
  );

  const onSave = async () => {
    setIsSaving(true);
    setSaved(false);
    const nextSettings = normalizeUserSettings({
      displayName,
      quizTimerSeconds: Number(quizTimerSeconds),
      reviewAutoOpen,
      voiceEnabled,
    });

    writeSettingsCookie(nextSettings);
    router.refresh();
    setSaved(true);
    setIsSaving(false);
  };

  return (
    <section className="scene-panel p-6 sm:p-7">
      <div className="settings-row">
        <div>
          <strong>표시 이름</strong>
          <p className="body">사이드바와 상단 프로필에 바로 반영됩니다.</p>
        </div>
        <input
          className="settings-input"
          type="text"
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          placeholder="학습자"
        />
      </div>

      <div className="settings-row">
        <div>
          <strong>퀴즈 타이머</strong>
          <p className="body">단어, 청크, 장면 퀴즈에 공통 적용됩니다.</p>
        </div>
        <select
          className="settings-select"
          value={quizTimerSeconds}
          onChange={(event) => setQuizTimerSeconds(event.target.value)}
        >
          <option value="8">8초</option>
          <option value="10">10초</option>
          <option value="12">12초</option>
          <option value="15">15초</option>
        </select>
      </div>

      <div className="settings-row">
        <div>
          <strong>복습 큐 자동 열기</strong>
          <p className="body">복습이 생기면 리뷰 페이지에서 바로 보이게 합니다.</p>
        </div>
        <button type="button" className={`scene-chip ${reviewAutoOpen ? 'yellow' : 'olive'}`} onClick={() => setReviewAutoOpen((value) => !value)}>
          {reviewAutoOpen ? '켜짐' : '꺼짐'}
        </button>
      </div>

      <div className="settings-row">
        <div>
          <strong>음성 안내</strong>
          <p className="body">단어 상세의 음성 듣기 버튼 동작에 사용됩니다.</p>
        </div>
        <button type="button" className={`scene-chip ${voiceEnabled ? 'yellow' : 'olive'}`} onClick={() => setVoiceEnabled((value) => !value)}>
          {voiceEnabled ? '켜짐' : '꺼짐'}
        </button>
      </div>

      <div className="settings-row settings-row-compact">
        <div className="settings-preview">
          <strong>적용 미리보기</strong>
          <p className="body">
            {preview.displayName} · {preview.quizTimerSeconds}초 · 복습 {preview.reviewAutoOpen ? '자동 열기' : '수동'} · 음성 {preview.voiceEnabled ? '켜짐' : '꺼짐'}
          </p>
        </div>
        <button type="button" className="btn primary" onClick={onSave} disabled={isSaving}>
          {isSaving ? '저장 중' : saved ? '저장 완료' : '저장하기'}
        </button>
      </div>
    </section>
  );
}
