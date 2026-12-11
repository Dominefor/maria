import type {
  QuizConfig,
  QuizQuestion,
  StudyProgress,
  TextbookDiagram,
  TopicId,
  TopicSection,
} from '../types/study';

export const DEFAULT_PROGRESS: StudyProgress = {
  completedTopicIds: [],
  excludedTopicIds: [],
  masteredQuestionIds: [],
  reviewQueueQuestionIds: [],
  quizHistory: [],
};

export function shuffleWithRng<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function toggleItem<T>(list: readonly T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}

export function filterEligibleQuestions(
  questions: readonly QuizQuestion[],
  config: QuizConfig,
  progress: StudyProgress
): QuizQuestion[] {
  const selectedTopics = new Set(config.topicIds);
  const selectedModes = new Set(config.modes);
  const excludedTopics = new Set<TopicId>(progress.excludedTopicIds);
  if (config.excludeCompletedTopics) {
    for (const id of progress.completedTopicIds) {
      excludedTopics.add(id);
    }
  }
  const masteredSet = new Set(
    config.excludeMasteredQuestions ? progress.masteredQuestionIds : []
  );

  return questions.filter((q) => {
    if (!selectedTopics.has(q.topicId)) return false;
    if (!selectedModes.has(q.mode)) return false;
    if (excludedTopics.has(q.topicId)) return false;
    if (masteredSet.has(q.id)) return false;
    return true;
  });
}

export function buildQuizSession(
  questions: readonly QuizQuestion[],
  config: QuizConfig,
  progress: StudyProgress,
  rng: () => number = Math.random
): QuizQuestion[] {
  const eligible = filterEligibleQuestions(questions, config, progress);
  if (eligible.length === 0 || config.questionCount <= 0) {
    return [];
  }

  let ordered: QuizQuestion[];
  if (config.prioritizeReviewQueue && progress.reviewQueueQuestionIds.length > 0) {
    const reviewSet = new Set(progress.reviewQueueQuestionIds);
    const reviewFirst = shuffleWithRng(
      eligible.filter((q) => reviewSet.has(q.id)),
      rng
    );
    const rest = shuffleWithRng(
      eligible.filter((q) => !reviewSet.has(q.id)),
      rng
    );
    ordered = [...reviewFirst, ...rest];
  } else {
    ordered = shuffleWithRng(eligible, rng);
  }

  return ordered.slice(0, Math.min(config.questionCount, ordered.length));
}

export function applyFlashcardGrade(
  progress: StudyProgress,
  questionId: string,
  grade: 'know' | 'repeat'
): StudyProgress {
  if (grade === 'know') {
    const mastered = progress.masteredQuestionIds.includes(questionId)
      ? progress.masteredQuestionIds
      : [...progress.masteredQuestionIds, questionId];
    return {
      ...progress,
      masteredQuestionIds: mastered,
      reviewQueueQuestionIds: progress.reviewQueueQuestionIds.filter((id) => id !== questionId),
    };
  }
  const reviewQueue = progress.reviewQueueQuestionIds.includes(questionId)
    ? progress.reviewQueueQuestionIds
    : [...progress.reviewQueueQuestionIds, questionId];
  return {
    ...progress,
    masteredQuestionIds: progress.masteredQuestionIds.filter((id) => id !== questionId),
    reviewQueueQuestionIds: reviewQueue,
  };
}

export function markTopicCompleted(
  progress: StudyProgress,
  topicId: TopicId,
  completed: boolean,
  alsoExcludeFromTests = true
): StudyProgress {
  const completedTopicIds = completed
    ? progress.completedTopicIds.includes(topicId)
      ? progress.completedTopicIds
      : [...progress.completedTopicIds, topicId]
    : progress.completedTopicIds.filter((id) => id !== topicId);

  let excludedTopicIds = progress.excludedTopicIds;
  if (completed && alsoExcludeFromTests) {
    excludedTopicIds = excludedTopicIds.includes(topicId)
      ? excludedTopicIds
      : [...excludedTopicIds, topicId];
  } else if (!completed) {
    excludedTopicIds = excludedTopicIds.filter((id) => id !== topicId);
  }

  return {
    ...progress,
    completedTopicIds,
    excludedTopicIds,
  };
}

export function computeStudyOverview(
  topics: readonly TopicSection[],
  questions: readonly QuizQuestion[],
  diagrams: readonly TextbookDiagram[],
  progress: StudyProgress
) {
  const completedSet = new Set(progress.completedTopicIds);
  const masteredSet = new Set(progress.masteredQuestionIds);

  const totalTopics = topics.length;
  const completedTopics = topics.filter((t) => completedSet.has(t.id)).length;
  const totalQuestions = questions.length;
  const masteredQuestions = questions.filter((q) => masteredSet.has(q.id)).length;

  return {
    totalTopics,
    completedTopics,
    completionPercent: totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0,
    totalQuestions,
    masteredQuestions,
    reviewQueueCount: progress.reviewQueueQuestionIds.length,
    totalDiagrams: diagrams.length,
  };
}

export function resolvePublicAsset(relativePath: string): string {
  const clean = relativePath.replace(/^\.?\//, '');
  const base =
    typeof import.meta !== 'undefined' &&
    (import.meta as {env?: {BASE_URL?: string}}).env?.BASE_URL
      ? (import.meta as {env?: {BASE_URL?: string}}).env!.BASE_URL!
      : './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${clean}`;
}
