"use client";

import Link from 'next/link';
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';

type WordbookRow = {
  id: string;
  word: string;
  meaningKo: string;
  ipa?: string | null;
  partOfSpeech?: string | null;
  type: string;
  wrongCount: number;
  starred: boolean;
};

export function WordbookBrowser({ rows, emptyMessage = '별 체크된 단어가 없습니다.' }: { rows: WordbookRow[]; emptyMessage?: string }) {
  const [query, setQuery] = useState('');

  const filteredRows = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return rows.filter((row) => {
      const matchesQuery =
        !normalized ||
        row.word.toLowerCase().includes(normalized) ||
        row.meaningKo.toLowerCase().includes(normalized) ||
        (row.ipa ?? '').toLowerCase().includes(normalized);

      return matchesQuery;
    });
  }, [query, rows]);

  return (
    <div className="space-y-4">
      <div className="row flex-wrap">
        <div className="relative w-full max-w-md">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-10"
            placeholder="단어, 뜻, 발음 검색"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="word-table">
        {filteredRows.length > 0 ? (
          filteredRows.map((word) => (
            <div key={word.id} className="word-row">
              <Link href={`/word/${word.id}` as never} className="font-semibold hover:underline">
                {word.word}
              </Link>
              <span>{word.meaningKo}</span>
              <span>{word.ipa ?? '-'}</span>
              <span>{word.partOfSpeech ?? word.type}</span>
              <span>{word.wrongCount ? `${word.wrongCount}회 오답` : '학습 전'}</span>
              <Link href={`/word/${word.id}` as never} className="btn">
                상세
              </Link>
            </div>
          ))
        ) : (
          <div className="p-6 text-sm text-muted">{emptyMessage}</div>
        )}
      </div>
    </div>
  );
}
