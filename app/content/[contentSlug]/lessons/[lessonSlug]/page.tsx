import { redirect } from 'next/navigation';
import { getContentBySlug } from '@/lib/content';

export const dynamic = 'force-dynamic';

export default async function LessonDetailPage({
  params,
}: {
  params: Promise<{ contentSlug: string; lessonSlug: string }>;
}) {
  const { contentSlug } = await params;
  const content = await getContentBySlug(contentSlug);
  redirect(content ? `/content/${content.slug}/levels` : '/');
}
