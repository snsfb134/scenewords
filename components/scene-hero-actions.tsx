"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';

type SceneHeroActionsProps = {
  primaryHref: string;
  primaryLabel: string;
  audioText: string;
  bookmarkKey: string;
  bookmarkLabel?: string;
};

function inferSpeechLang(text: string) {
  return /[a-zA-Z]/.test(text) ? 'en-US' : 'ko-KR';
}

function readVoiceEnabledFromCookie() {
  if (typeof document === 'undefined') return true;

  const match = document.cookie.match(/(?:^|;\s*)scenewords_user_settings=([^;]+)/);
  if (!match) return true;

  try {
    const parsed = JSON.parse(decodeURIComponent(match[1])) as { voiceEnabled?: boolean };
    return parsed.voiceEnabled ?? true;
  } catch {
    return true;
  }
}

export function SceneHeroActions({
  primaryHref,
  primaryLabel,
  audioText,
  bookmarkKey,
  bookmarkLabel = '북마크',
}: SceneHeroActionsProps) {
  const [bookmarked, setBookmarked] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(bookmarkKey);
      setBookmarked(Boolean(raw && JSON.parse(raw) === true));
    } catch {
      setBookmarked(false);
    }

    setVoiceEnabled(readVoiceEnabledFromCookie());
  }, [bookmarkKey]);

  const speak = () => {
    if (!voiceEnabled || typeof window === 'undefined' || !('speechSynthesis' in window) || !audioText.trim()) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(audioText);
    utterance.lang = inferSpeechLang(audioText);
    window.speechSynthesis.speak(utterance);
  };

  const toggleBookmark = () => {
    try {
      const next = !bookmarked;
      setBookmarked(next);
      window.localStorage.setItem(bookmarkKey, JSON.stringify(next));
    } catch {
      setBookmarked((value) => !value);
    }
  };

  return (
    <div className="hero-actions">
      <Link href={primaryHref as never} className="btn primary">
        {primaryLabel}
      </Link>
      <button className="btn" type="button" onClick={speak} disabled={!voiceEnabled}>
        {voiceEnabled ? '음성 듣기' : '음성 꺼짐'}
      </button>
      <button className="btn" type="button" onClick={toggleBookmark} aria-pressed={bookmarked}>
        {bookmarkLabel}
      </button>
    </div>
  );
}
