"use client";

import Link from 'next/link';
import { Star } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

type WordDetailActionsProps = {
  primaryHref: string;
  primaryLabel: string;
  wordId: string;
  wordText: string;
  initialStarred: boolean;
};

function inferSpeechLang(text: string) {
  return /[a-zA-Z]/.test(text) ? 'en-US' : 'ko-KR';
}

export function WordDetailActions({ primaryHref, primaryLabel, wordId, wordText, initialStarred }: WordDetailActionsProps) {
  const [starred, setStarred] = useState(initialStarred);
  const [isSaving, setIsSaving] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  useEffect(() => {
    setStarred(initialStarred);
  }, [initialStarred]);

  useEffect(() => () => window.speechSynthesis?.cancel?.(), []);

  const wordLabel = useMemo(() => wordText.trim() || 'word', [wordText]);

  const speakOnce = () => {
    if (isSpeaking || typeof window === 'undefined' || !('speechSynthesis' in window) || !wordLabel) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(wordLabel);
    utterance.lang = inferSpeechLang(wordLabel);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const toggleStar = async () => {
    if (isSaving) return;
    const next = !starred;
    setStarred(next);
    setIsSaving(true);

    try {
      const response = await fetch('/api/vocabulary/star', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ wordId, starred: next }),
      });

      if (!response.ok) {
        throw new Error('Failed to update star state');
      }
    } catch {
      setStarred(!next);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="hero-actions">
      <Link href={primaryHref as never} className="btn primary">
        {primaryLabel}
      </Link>
      <button className="btn" type="button" onClick={speakOnce} disabled={isSpeaking}>
        {isSpeaking ? '재생 중' : '음성 듣기'}
      </button>
      <button className="btn" type="button" onClick={toggleStar} aria-pressed={starred} disabled={isSaving}>
        <Star className="mr-1 h-4 w-4" fill={starred ? 'currentColor' : 'none'} />
        {starred ? '별 체크됨' : '별 체크'}
      </button>
    </div>
  );
}
