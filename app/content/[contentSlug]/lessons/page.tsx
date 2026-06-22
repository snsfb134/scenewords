import { redirect } from 'next/navigation';
import { getContentBySlug } from '@/lib/content';

export const dynamic = 'force-dynamic';

export default async function LessonsPage({
  params,
}: {
  params: Promise<{ contentSlug: string }>;
}) {
  const { contentSlug } = await params;
  const content = await getContentBySlug(contentSlug);
  redirect(content ? `/content/${content.slug}/levels` : '/');
}
