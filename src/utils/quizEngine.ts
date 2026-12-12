import type {
  CourseFilter,
  QuizConfig,
  QuizQuestion,
  SrsCardState,
  StudyProgress,
  TextbookDiagram,
  TopicId,
  TopicSection,
} from '../types/study';

export const DAY_MS = 24 * 60 * 60 * 1000;

export const DEFAULT_PROGRESS: StudyProgress = {
  completedTopicIds: [],
  excludedTopicIds: [],
  masteredQuestionIds: [],
  reviewQueueQuestionIds: [],
  quizHistory: [],
  srsByQuestionId: {},
  topicStats: {},
  bookmarkedNoteKeys: [],
  bookmarkedCheatSheetIds: [],
  bookmarkedQuestionIds: [],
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

export function getDueQuestionIds(
  questions: readonly QuizQuestion[],
  progress: StudyProgress,
  now: number = Date.now()
): string[] {
  const excludedSet = new Set(progress.excludedTopicIds);
  const masteredSet = new Set(progress.masteredQuestionIds);
  const reviewSet = new Set(progress.reviewQueueQuestionIds);
  const srs = progress.srsByQuestionId ?? {};

  return questions
    .filter((q) => {
      if (excludedSet.has(q.topicId)) return false;
      if (masteredSet.has(q.id)) return false;
      if (reviewSet.has(q.id)) return true;
      const card = srs[q.id];
      return card !== undefined && card.nextReviewAt <= now;
    })
    .map((q) => q.id);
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
  rng: () => number = Math.random,
  now: number = Date.now()
): QuizQuestion[] {
  const eligible = filterEligibleQuestions(questions, config, progress);
  if (eligible.length === 0 || config.questionCount <= 0) {
    return [];
  }

  const srs = progress.srsByQuestionId ?? {};
  const dueSet = new Set(progress.reviewQueueQuestionIds);
  for (const [id, state] of Object.entries(srs)) {
    if (state.nextReviewAt <= now) {
      dueSet.add(id);
    }
  }

  let ordered: QuizQuestion[];
  if (config.prioritizeReviewQueue && dueSet.size > 0) {
    const reviewFirst = shuffleWithRng(
      eligible.filter((q) => dueSet.has(q.id)),
      rng
    );
    const rest = shuffleWithRng(
      eligible.filter((q) => !dueSet.has(q.id)),
      rng
    );
    ordered = [...reviewFirst, ...rest];
  } else {
    ordered = shuffleWithRng(eligible, rng);
  }

  return ordered.slice(0, Math.min(config.questionCount, ordered.length));
}

function getBoxDelayDays(box: 1 | 2 | 3 | 4): number {
  switch (box) {
    case 1:
      return 0;
    case 2:
      return 1;
    case 3:
      return 3;
    case 4:
      return 7;
  }
}

export function recordQuestionOutcome(
  progress: StudyProgress,
  questionId: string,
  topicId: TopicId | undefined,
  correct: boolean,
  now: number = Date.now()
): StudyProgress {
  const prevSrs = progress.srsByQuestionId ?? {};
  const prevCard: SrsCardState | undefined = prevSrs[questionId];
  const nextBox: 1 | 2 | 3 | 4 = correct
    ? (Math.min(4, (prevCard?.box ?? 1) + 1) as 1 | 2 | 3 | 4)
    : 1;
  const nextReviewAt = now + getBoxDelayDays(nextBox) * DAY_MS;

  const nextCard: SrsCardState = {
    box: nextBox,
    nextReviewAt,
    seen: (prevCard?.seen ?? 0) + 1,
    correct: (prevCard?.correct ?? 0) + (correct ? 1 : 0),
  };

  const nextTopicStats = {...(progress.topicStats ?? {})};
  if (topicId) {
    const prevTopic = nextTopicStats[topicId] ?? {answered: 0, correct: 0};
    nextTopicStats[topicId] = {
      answered: prevTopic.answered + 1,
      correct: prevTopic.correct + (correct ? 1 : 0),
    };
  }

  const nextReviewQueue = correct
    ? progress.reviewQueueQuestionIds.filter((id) => id !== questionId)
    : progress.reviewQueueQuestionIds.includes(questionId)
      ? progress.reviewQueueQuestionIds
      : [...progress.reviewQueueQuestionIds, questionId];

  const nextMastered = correct
    ? progress.masteredQuestionIds
    : progress.masteredQuestionIds.filter((id) => id !== questionId);

  return {
    ...progress,
    masteredQuestionIds: nextMastered,
    reviewQueueQuestionIds: nextReviewQueue,
    srsByQuestionId: {
      ...prevSrs,
      [questionId]: nextCard,
    },
    topicStats: nextTopicStats,
  };
}

export function applyFlashcardGrade(
  progress: StudyProgress,
  questionId: string,
  grade: 'know' | 'repeat',
  topicId?: TopicId,
  now: number = Date.now()
): StudyProgress {
  const updated = recordQuestionOutcome(progress, questionId, topicId, grade === 'know', now);
  if (grade === 'know') {
    const mastered = updated.masteredQuestionIds.includes(questionId)
      ? updated.masteredQuestionIds
      : [...updated.masteredQuestionIds, questionId];
    return {
      ...updated,
      masteredQuestionIds: mastered,
      reviewQueueQuestionIds: updated.reviewQueueQuestionIds.filter((id) => id !== questionId),
    };
  }
  return updated;
}

export function getWeakTopicIds(
  topics: readonly TopicSection[],
  progress: StudyProgress
): TopicId[] {
  const stats = progress.topicStats ?? {};
  const topicIds = new Set(topics.map((t) => t.id));
  return Object.entries(stats)
    .filter(([id, s]) => topicIds.has(id as TopicId) && s.answered >= 1 && s.correct / s.answered < 0.8)
    .sort((a, b) => a[1].correct / a[1].answered - b[1].correct / b[1].answered)
    .map(([id]) => id as TopicId);
}

export function buildQuickFiveMinuteSession(
  questions: readonly QuizQuestion[],
  topics: readonly TopicSection[],
  progress: StudyProgress,
  courseFilter: CourseFilter,
  now: number = Date.now(),
  rng: () => number = Math.random,
  targetCount: number = 8
): QuizQuestion[] {
  const scopedTopics =
    courseFilter === 'all'
      ? topics
      : topics.filter((t) => (t.course ?? 'anatomy') === courseFilter);
  const scopedTopicSet = new Set(scopedTopics.map((t) => t.id));
  const excludedSet = new Set(progress.excludedTopicIds);
  const masteredSet = new Set(progress.masteredQuestionIds);

  const pool = questions.filter(
    (q) =>
      scopedTopicSet.has(q.topicId) && !excludedSet.has(q.topicId) && !masteredSet.has(q.id)
  );
  const fallbackPool =
    pool.length > 0 ? pool : questions.filter((q) => scopedTopicSet.has(q.topicId));
  if (fallbackPool.length === 0) return [];

  const dueSet = new Set(getDueQuestionIds(fallbackPool, progress, now));
  const weakTopicSet = new Set(getWeakTopicIds(scopedTopics, progress));

  const dueQuestions = shuffleWithRng(
    fallbackPool.filter((q) => dueSet.has(q.id)),
    rng
  );
  const weakQuestions = shuffleWithRng(
    fallbackPool.filter((q) => !dueSet.has(q.id) && weakTopicSet.has(q.topicId)),
    rng
  );
  const remaining = shuffleWithRng(
    fallbackPool.filter((q) => !dueSet.has(q.id) && !weakTopicSet.has(q.topicId)),
    rng
  );

  // Mix interactive + standard modes softly in remaining bucket
  const combined = [...dueQuestions, ...weakQuestions, ...remaining];
  const seen = new Set<string>();
  const result: QuizQuestion[] = [];
  for (const q of combined) {
    if (seen.has(q.id)) continue;
    seen.add(q.id);
    result.push(q);
    if (result.length >= targetCount) break;
  }
  return result;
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

export function exportProgressJson(progress: StudyProgress): string {
  return JSON.stringify(
    {
      version: 2,
      exportedAt: new Date().toISOString(),
      progress,
    },
    null,
    2
  );
}

export function importProgressJson(raw: string): StudyProgress | null {
  try {
    const parsed = JSON.parse(raw) as {progress?: unknown} | Record<string, unknown>;
    const candidate =
      parsed && typeof parsed === 'object' && 'progress' in parsed && parsed.progress
        ? (parsed.progress as Record<string, unknown>)
        : (parsed as Record<string, unknown>);
    if (!candidate || typeof candidate !== 'object') return null;

    if (
      !Array.isArray(candidate.completedTopicIds) ||
      !Array.isArray(candidate.masteredQuestionIds)
    ) {
      return null;
    }

    return {
      completedTopicIds: candidate.completedTopicIds.filter(
        (x): x is TopicId => typeof x === 'string'
      ),
      excludedTopicIds: Array.isArray(candidate.excludedTopicIds)
        ? candidate.excludedTopicIds.filter((x): x is TopicId => typeof x === 'string')
        : [],
      masteredQuestionIds: candidate.masteredQuestionIds.filter(
        (x): x is string => typeof x === 'string'
      ),
      reviewQueueQuestionIds: Array.isArray(candidate.reviewQueueQuestionIds)
        ? candidate.reviewQueueQuestionIds.filter((x): x is string => typeof x === 'string')
        : [],
      quizHistory: Array.isArray(candidate.quizHistory) ? candidate.quizHistory : [],
      srsByQuestionId:
        candidate.srsByQuestionId && typeof candidate.srsByQuestionId === 'object'
          ? (candidate.srsByQuestionId as StudyProgress['srsByQuestionId'])
          : {},
      topicStats:
        candidate.topicStats && typeof candidate.topicStats === 'object'
          ? (candidate.topicStats as StudyProgress['topicStats'])
          : {},
      bookmarkedNoteKeys: Array.isArray(candidate.bookmarkedNoteKeys)
        ? candidate.bookmarkedNoteKeys.filter((x): x is string => typeof x === 'string')
        : [],
      bookmarkedCheatSheetIds: Array.isArray(candidate.bookmarkedCheatSheetIds)
        ? candidate.bookmarkedCheatSheetIds.filter((x): x is string => typeof x === 'string')
        : [],
      bookmarkedQuestionIds: Array.isArray(candidate.bookmarkedQuestionIds)
        ? candidate.bookmarkedQuestionIds.filter((x): x is string => typeof x === 'string')
        : [],
    };
  } catch {
    return null;
  }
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
