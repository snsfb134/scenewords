import { redirect } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function LevelListPage({
  params,
}: {
  params: Promise<{ contentSlug: string }>;
}) {
  const { contentSlug } = await params;
  redirect(`/content/${contentSlug}`);
}
