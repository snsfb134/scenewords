import { redirect } from 'next/navigation';

import { AppShell, PageEyebrow, PageLead, PageTitle } from '@/components/app-shell';
import { ReviewWorkbench } from '@/components/review-workbench';
import { requireAdmin } from '@/lib/admin-auth';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function AdminReviewPage({ searchParams }: { searchParams: Promise<{ item?: string }> }) {
  const user = await requireAdmin();
  if (!user) redirect('/login?next=/admin/review');
  const { item } = await searchParams;
  const content = await prisma.content.findUnique({ where: { slug: 'intern' }, select: { id: true } });
  const items = content ? await prisma.learningItem.findMany({
    where: { contentId: content.id },
    include: {
      lesson: { select: { title: true, sceneName: true, rawScript: true } },
      outgoingLinks: { include: { targetItem: { select: { id: true, text: true, mode: true } } } },
    },
    orderBy: [{ qaStatus: 'asc' }, { level: 'asc' }, { rank: 'asc' }],
  }) : [];

  const reviewItems = items.map(({ outgoingLinks, ...reviewItem }) => ({ ...reviewItem, links: outgoingLinks }));
  return <AppShell subtitle="콘텐츠 품질 검수" profileName={user.name ?? '관리자'} profileLevel="Admin" profileBadge="QA">
    <PageEyebrow>The Intern · Quality v1</PageEyebrow>
    <PageTitle>수동 검수 워크벤치</PageTitle>
    <PageLead>원문 근거와 학습용 보충을 분리해 확인하고, 승인된 데이터만 다음 품질 버전에 반영합니다.</PageLead>
    <div className="mt-7"><ReviewWorkbench items={reviewItems} selectedId={item} /></div>
  </AppShell>;
}
