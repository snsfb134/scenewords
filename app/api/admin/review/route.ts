import { NextResponse } from 'next/server';

import { requireAdmin } from '@/lib/admin-auth';
import { prisma } from '@/lib/db';
import { REVIEW_STATUSES, type ReviewPatch, writeReviewOverride } from '@/lib/review-overrides';

type RequestBody = {
  itemId?: string;
  status?: string;
  reason?: string;
  patch?: ReviewPatch;
  relatedItemIds?: string[];
};

export async function POST(request: Request) {
  const user = await requireAdmin();
  if (!user) return NextResponse.json({ message: 'Forbidden' }, { status: 403 });

  const body = (await request.json().catch(() => null)) as RequestBody | null;
  if (!body?.itemId || !body.status || !REVIEW_STATUSES.includes(body.status as (typeof REVIEW_STATUSES)[number])) {
    return NextResponse.json({ message: 'Invalid review payload' }, { status: 400 });
  }

  const item = await prisma.learningItem.findUnique({
    where: { id: body.itemId },
    select: { id: true, contentId: true, sourceKey: true, mode: true },
  });
  if (!item) return NextResponse.json({ message: 'Review item not found' }, { status: 404 });

  const patch = body.patch ?? {};
  const reviewedAt = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.learningItem.update({
      where: { id: item.id },
      data: {
        ...pickPatch(patch),
        qaStatus: body.status as (typeof REVIEW_STATUSES)[number],
        reviewReason: body.reason?.trim() || null,
        reviewedById: user.id,
        reviewedAt,
      },
    });

    if (body.relatedItemIds) {
      await tx.learningItemLink.deleteMany({ where: { sourceItemId: item.id, relationType: 'related' } });
      const uniqueTargetIds = [...new Set(body.relatedItemIds)].filter((targetId) => targetId !== item.id);
      if (uniqueTargetIds.length > 0) {
        await tx.learningItemLink.createMany({
          data: uniqueTargetIds.map((targetItemId) => ({ sourceItemId: item.id, targetItemId, relationType: 'related' })),
        });
      }
    }

    await tx.reviewDecision.upsert({
      where: { contentId_sourceKey: { contentId: item.contentId, sourceKey: item.sourceKey } },
      create: {
        contentId: item.contentId,
        sourceKey: item.sourceKey,
        status: body.status as (typeof REVIEW_STATUSES)[number],
        reason: body.reason?.trim() || null,
        patch: JSON.stringify({ ...patch, relatedItemIds: body.relatedItemIds ?? patch.relatedItemIds ?? [] }),
        reviewerId: user.id,
        reviewedAt,
      },
      update: {
        status: body.status as (typeof REVIEW_STATUSES)[number],
        reason: body.reason?.trim() || null,
        patch: JSON.stringify({ ...patch, relatedItemIds: body.relatedItemIds ?? patch.relatedItemIds ?? [] }),
        reviewerId: user.id,
        reviewedAt,
      },
    });
  });

  await writeReviewOverride({
    sourceKey: item.sourceKey,
    status: body.status as (typeof REVIEW_STATUSES)[number],
    reason: body.reason?.trim() || undefined,
    patch: { ...patch, relatedItemIds: body.relatedItemIds ?? patch.relatedItemIds },
    reviewerId: user.id,
    reviewedAt: reviewedAt.toISOString(),
    reviewVersion: 'intern-quality-v1',
  });

  return NextResponse.json({ ok: true });
}

function pickPatch(patch: ReviewPatch) {
  return {
    ...(patch.text !== undefined ? { text: patch.text.trim() } : {}),
    ...(patch.meaningKo !== undefined ? { meaningKo: patch.meaningKo.trim() } : {}),
    ...(patch.contextMeaningKo !== undefined ? { contextMeaningKo: patch.contextMeaningKo.trim() || null } : {}),
    ...(patch.nuanceKo !== undefined ? { nuanceKo: patch.nuanceKo.trim() || null } : {}),
    ...(patch.exampleEn !== undefined ? { exampleEn: patch.exampleEn.trim() || null } : {}),
    ...(patch.exampleKo !== undefined ? { exampleKo: patch.exampleKo.trim() || null } : {}),
    ...(patch.partOfSpeech !== undefined ? { partOfSpeech: patch.partOfSpeech.trim() || null } : {}),
    ...(patch.supplementalEn !== undefined ? { supplementalEn: patch.supplementalEn.trim() || null } : {}),
    ...(patch.supplementalKo !== undefined ? { supplementalKo: patch.supplementalKo.trim() || null } : {}),
  };
}
