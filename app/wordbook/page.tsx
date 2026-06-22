import { cookies } from 'next/headers';
import { AppShell, PageEyebrow, PageLead, PageTitle, ShellSection } from '@/components/app-shell';
import { ContentSwitcher } from '@/components/content-switcher';
import { WordbookBrowser } from '@/components/wordbook-browser';
import { getContents, getUserVocabularyRows, getContentDisplayLabel, getNextRequiredLevel, getProgressPercentFromLevels, getUserContentProgress, getUserLevelProgressSummaries } from '@/lib/content';
import { getSessionUserFromCookies } from '@/lib/auth';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';

export const dynamic = 'force-dynamic';

export default async function WordbookPage() {
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const cookieStore = await cookies();
  const cookieContentSlug = cookieStore.get(ACTIVE_CONTENT_COOKIE)?.value;
  const activeContent =
    contents.find((content) => content.slug === cookieContentSlug)?.slug ? contents.find((content) => content.slug === cookieContentSlug) : contents[0];
  const displayContents = contents.map((content) => ({ ...content, title: getContentDisplayLabel(content.slug, content.title) }));
  const activeContentLabel = activeContent ? getContentDisplayLabel(activeContent.slug, activeContent.title) : '인턴영화';
  const progress = activeContent ? await getUserContentProgress(activeContent.id, user?.id) : null;
  const levelSummaries = activeContent ? await getUserLevelProgressSummaries(activeContent.id, user?.id) : [];
  const nextRequiredLevel = getNextRequiredLevel(levelSummaries, activeContent?.totalLevels ?? 1);
  const profilePercent = activeContent
    ? getProgressPercentFromLevels({
        masteredWords: progress?.masteredWords ?? 0,
        totalWords: activeContent.totalWords,
        completedLevels: progress?.completedLevels ?? [],
        totalLevels: activeContent.totalLevels,
      })
    : 0;
  const rows = activeContent ? await getUserVocabularyRows({ userId: user?.id, contentId: activeContent.id, limit: 20, starredOnly: true }) : [];

  return (
    <AppShell
      subtitle="단어장"
      navVariant="wordbook"
      showProfile
      profileName={user?.name ?? '학습자'}
      profileLevel={`Lv. ${nextRequiredLevel}`}
      profileBadge={`${profilePercent}%`}
    >
      <div className="space-y-6">
        <ShellSection>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <PageEyebrow>Wordbook</PageEyebrow>
              <PageTitle>{activeContentLabel} 단어장</PageTitle>
              <PageLead>별 체크한 단어만 모아서 다시 찾고 복습합니다.</PageLead>
            </div>
            <ContentSwitcher activeLabel={activeContentLabel} activeSlug={activeContent?.slug ?? 'intern'} items={displayContents} />
          </div>
        </ShellSection>

        <WordbookBrowser
          rows={rows.map((row) => ({
            id: row.id,
            word: row.word,
            meaningKo: row.meaningKo,
            ipa: row.ipa ?? null,
            partOfSpeech: row.partOfSpeech ?? null,
            type: row.type,
            wrongCount: row.wrongCount,
            starred: row.starred,
          }))}
        />
      </div>
    </AppShell>
  );
}
