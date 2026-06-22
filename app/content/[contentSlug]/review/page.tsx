import { redirect } from 'next/navigation';
import { notFound } from 'next/navigation';

export const dynamic = 'force-dynamic';

export default async function ReviewPage({
  params,
}: {
  params: Promise<{ contentSlug: string }>;
}) {
  const { contentSlug } = await params;
  if (!contentSlug) notFound();
  redirect('/review');
}
