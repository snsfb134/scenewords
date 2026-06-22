import { AppShell, PageEyebrow, PageLead, PageTitle } from '@/components/app-shell';
import { LogoutButton } from '@/components/logout-button';
import { getSessionUserFromCookies } from '@/lib/auth';
import { cookies } from 'next/headers';
import { getContents, getContentDisplayLabel, getNextRequiredLevel, getProgressPercentFromLevels, getUserContentProgress, getUserLevelProgressSummaries } from '@/lib/content';
import { ACTIVE_CONTENT_COOKIE } from '@/lib/content-selection';
import { SettingsPanel } from '@/components/settings-panel';
import { getUserSettingsFromCookies } from '@/lib/user-settings-server';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const user = await getSessionUserFromCookies();
  const contents = await getContents();
  const cookieStore = await cookies();
  const cookieContentSlug = cookieStore.get(ACTIVE_CONTENT_COOKIE)?.value;
  const activeContent =
    contents.find((content) => content.slug === cookieContentSlug)?.slug ? contents.find((content) => content.slug === cookieContentSlug) : contents[0];
  const activeContentLabel = activeContent ? getContentDisplayLabel(activeContent.slug, activeContent.title) : '인턴영화';
  const settings = await getUserSettingsFromCookies();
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

  return (
    <AppShell
      subtitle="설정"
      navVariant="settings"
      showProfile
      profileName={settings.displayName || user?.name || '학습자'}
      profileLevel={`Lv. ${nextRequiredLevel}`}
      profileBadge={`${profilePercent}%`}
    >
      <div className="space-y-6">
        <div className="space-y-2">
          <PageEyebrow>Settings</PageEyebrow>
          <PageTitle>{activeContentLabel} 학습 환경 설정</PageTitle>
          <PageLead>부가 화면도 같은 버튼, 배지, 리스트 스타일을 사용합니다.</PageLead>
        </div>

        <SettingsPanel initialSettings={settings} />

        <section className="scene-panel p-6 sm:p-7">
          <div className="settings-row">
            <div>
              <strong>로그아웃</strong>
              <p className="body">현재 계정에서 나가고 로그인 화면으로 돌아갑니다.</p>
            </div>
            <LogoutButton className="btn danger" />
          </div>
        </section>
      </div>
    </AppShell>
  );
}
