export type ContentVisibility = 'public' | 'private' | 'demo' | 'archived';

export type ContentSummary = {
  id: string;
  slug: string;
  title: string;
  type: 'movie' | 'youtube' | 'interview' | 'daily' | 'custom';
  description: string;
  totalWords: number;
  totalLevels: number;
  wordsPerLevel: number;
  visibility: ContentVisibility;
};

export type VocabularyChoice = {
  id: string;
  choiceText: string;
  isCorrect: boolean;
};

export type VocabularySummary = {
  id: string;
  word: string;
  meaningKo: string;
  type: 'word' | 'phrase' | 'phrasal_verb' | 'idiom';
  choices: VocabularyChoice[];
  ipa?: string;
  pronunciationKo?: string;
  partOfSpeech?: string;
  exampleEn?: string;
  exampleKo?: string;
};

export type LearningMode = 'word' | 'chunk' | 'pattern' | 'context' | 'review';

export type LearningItemType =
  | 'word'
  | 'chunk'
  | 'phrase'
  | 'phrasal_verb'
  | 'idiom'
  | 'pattern'
  | 'context_card';

export type CourseDraft = {
  courseSlug: string;
  courseTitle?: string;
  visibility: ContentVisibility;
};

export type LessonDraft = {
  courseSlug: string;
  lessonSlug: string;
  lessonTitle: string;
  sceneName?: string;
  sourceType?: string;
  sourceUrl?: string;
  visibility: ContentVisibility;
  topic?: string;
  rawScript?: string;
};

export type LearningGroupDraft = {
  mode: LearningMode;
  strategy: 'flexible_sets' | 'single_set' | 'lesson_pack';
  recommendedGroupSize?: number;
  estimatedGroups?: number;
};

export type LearningItemDraft = {
  mode: LearningMode;
  text: string;
  itemType: LearningItemType;
  meaningKo: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  originalLine?: string;
  sceneKo?: string;
  listeningPointKo?: string;
  relatedWords?: string[];
  relatedChunks?: string[];
  usageExamples?: string[];
  tags?: string[];
  importance?: number;
  listeningPriority?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
};

export type LessonSummary = {
  id: string;
  slug: string;
  title: string;
  sceneName?: string;
  rawScript?: string;
  orderIndex: number;
  topic?: string;
  sourceType?: string;
  visibility: ContentVisibility;
  counts: Record<LearningMode, number>;
};

export type LearningGroupSummary = {
  id: string;
  mode: LearningMode;
  groupIndex: number;
  displayName: string;
  groupType: string;
  itemCount: number;
  recommendedItemCount?: number;
};

export type LearningItemSummary = {
  id: string;
  mode: LearningMode;
  itemType: LearningItemType;
  text: string;
  meaningKo: string;
  contextMeaningKo?: string;
  nuanceKo?: string;
  exampleEn?: string;
  exampleKo?: string;
  originalLine?: string;
  sceneKo?: string;
  listeningPointKo?: string;
  relatedWords?: string[];
  relatedChunks?: string[];
  usageExamples?: string[];
  difficulty?: number;
  importance?: number;
  listeningPriority?: number;
  speakingUsefulness?: number;
  sceneUnderstandingPriority?: number;
  tags: string[];
};
