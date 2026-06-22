import fs from 'node:fs/promises';
import path from 'node:path';

export const REVIEW_STATUSES = ['pending', 'approved', 'excluded', 'source_review_required'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export type ReviewPatch = {
  text?: string;
  meaningKo?: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  partOfSpeech?: string;
  supplementalEn?: string;
  supplementalKo?: string;
  relatedItemIds?: string[];
};

export type ReviewOverride = {
  sourceKey: string;
  status: ReviewStatus;
  reason?: string;
  patch: ReviewPatch;
  reviewerId?: string;
  reviewedAt?: string;
  reviewVersion: string;
};

type ReviewOverrideFile = {
  courseSlug: 'intern';
  reviewVersion: string;
  updatedAt: string;
  overrides: ReviewOverride[];
};

const overridePath = path.join(process.cwd(), 'data', 'intern-review-overrides.json');

export async function readReviewOverrides(): Promise<ReviewOverrideFile> {
  try {
    return JSON.parse(await fs.readFile(overridePath, 'utf8')) as ReviewOverrideFile;
  } catch {
    return {
      courseSlug: 'intern',
      reviewVersion: 'intern-quality-v1',
      updatedAt: new Date(0).toISOString(),
      overrides: [],
    };
  }
}

export async function writeReviewOverride(nextOverride: ReviewOverride) {
  const current = await readReviewOverrides();
  const overrides = current.overrides.filter((entry) => entry.sourceKey !== nextOverride.sourceKey);
  overrides.push(nextOverride);
  overrides.sort((left, right) => left.sourceKey.localeCompare(right.sourceKey));

  const next: ReviewOverrideFile = {
    ...current,
    updatedAt: new Date().toISOString(),
    overrides,
  };
  await fs.writeFile(overridePath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return nextOverride;
}
