import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_CHEAT_SHEETS,
  ALL_DIAGRAMS,
  ALL_QUESTIONS,
  ALL_TOPICS,
  getCourseCheatSheets,
  getCourseDiagrams,
  getCourseTopics,
} from '../data/catalog.ts';
import {TEXTBOOK_DIAGRAMS} from '../data/diagrams.ts';
import {QUIZ_QUESTIONS} from '../data/questions.ts';
import {TOPICS} from '../data/topics.ts';
import type {QuizConfig, StudyProgress} from '../types/study.ts';
import {
  applyFlashcardGrade,
  buildQuizSession,
  computeStudyOverview,
  DEFAULT_PROGRESS,
  filterEligibleQuestions,
  markTopicCompleted,
  resolvePublicAsset,
} from './quizEngine.ts';

function seededRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('data integrity: all questions across Anatomy and Pathology are unique, valid, and cover all 21 topics and 41 diagrams', () => {
  const diagramMap = new Map(ALL_DIAGRAMS.map((d) => [d.id, d]));
  const diagramTopicIds = new Set(ALL_DIAGRAMS.map((d) => d.topicId));
  const ids = ALL_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ALL_QUESTIONS.length, 'Question IDs must be unique across both courses');
  assert.ok(ALL_QUESTIONS.length >= 160, 'Should have expanded bank across both courses');

  assert.equal(getCourseTopics('anatomy').length, 10);
  assert.equal(getCourseTopics('pathology').length, 11);
  assert.equal(getCourseDiagrams('anatomy').length, 27);
  assert.equal(getCourseDiagrams('pathology').length, 14);
  assert.ok(getCourseCheatSheets('anatomy').length >= 9);
  assert.ok(getCourseCheatSheets('pathology').length >= 7);
  assert.ok(ALL_CHEAT_SHEETS.length >= 16);

  const imageQuestions = ALL_QUESTIONS.filter((q) => q.mode === 'image');
  assert.ok(imageQuestions.length >= 41, 'Should have at least 41 image identification questions');

  const coveredDiagrams = new Set<string>();
  for (const q of ALL_QUESTIONS) {
    if (q.mode === 'choice' || q.mode === 'image') {
      assert.ok(
        q.options &&
          q.options.length === 4 &&
          typeof q.correctIndex === 'number' &&
          q.correctIndex >= 0 &&
          q.correctIndex < 4,
        `Question ${q.id} must have 4 options and valid correctIndex`
      );
    }
    if (q.mode === 'image') {
      assert.ok(q.diagramId, `Question ${q.id} missing diagramId`);
      assert.ok(q.targetNumber, `Question ${q.id} missing targetNumber`);
      const diagram = diagramMap.get(q.diagramId);
      assert.ok(diagram, `Diagram ${q.diagramId} not found for question ${q.id}`);
      const labelExists = diagram.labels.some((l) => l.num === q.targetNumber);
      assert.ok(
        labelExists,
        `Label "${q.targetNumber}" missing in diagram ${q.diagramId} for question ${q.id}`
      );
      coveredDiagrams.add(q.diagramId);
    }
  }

  for (const d of ALL_DIAGRAMS) {
    assert.ok(coveredDiagrams.has(d.id), `Diagram ${d.id} has no quiz question`);
  }

  for (const topic of ALL_TOPICS) {
    const tQuestions = ALL_QUESTIONS.filter((q) => q.topicId === topic.id);
    assert.ok(tQuestions.some((q) => q.mode === 'choice'), `Topic ${topic.id} missing choice mode`);
    assert.ok(
      tQuestions.some((q) => q.mode === 'flashcard'),
      `Topic ${topic.id} missing flashcard mode`
    );
    if (diagramTopicIds.has(topic.id)) {
      assert.ok(
        tQuestions.some((q) => q.mode === 'image'),
        `Topic ${topic.id} has diagrams in Atlas so it must also have image mode questions`
      );
    }
  }
});

test('filterEligibleQuestions excludes completed and mastered items when configured', () => {
  const progress: StudyProgress = {
    ...DEFAULT_PROGRESS,
    completedTopicIds: ['osteology'],
    excludedTopicIds: ['osteology'],
    masteredQuestionIds: ['q_cv_c1'],
  };
  const config: QuizConfig = {
    topicIds: ['osteology', 'cardiovascular'],
    modes: ['choice'],
    questionCount: 20,
    excludeCompletedTopics: true,
    excludeMasteredQuestions: true,
    prioritizeReviewQueue: true,
  };

  const eligible = filterEligibleQuestions(QUIZ_QUESTIONS, config, progress);
  assert.ok(eligible.length > 0);
  assert.ok(eligible.every((q) => q.topicId === 'cardiovascular'));
  assert.ok(!eligible.some((q) => q.id === 'q_cv_c1'));
});

test('buildQuizSession prioritizes reviewQueue questions before remaining questions and respects count', () => {
  const progress: StudyProgress = {
    ...DEFAULT_PROGRESS,
    reviewQueueQuestionIds: ['q_nv_f2', 'q_dg_f1'],
  };
  const config: QuizConfig = {
    topicIds: ['nervous', 'digestive', 'sensory'],
    modes: ['flashcard'],
    questionCount: 4,
    excludeCompletedTopics: true,
    excludeMasteredQuestions: false,
    prioritizeReviewQueue: true,
  };

  const session = buildQuizSession(QUIZ_QUESTIONS, config, progress, seededRng(7));
  assert.equal(session.length, 4);
  const firstTwoIds = new Set(session.slice(0, 2).map((q) => q.id));
  assert.deepEqual(firstTwoIds, new Set(['q_nv_f2', 'q_dg_f1']));
});

test('applyFlashcardGrade moves questions cleanly between mastered and review queues', () => {
  let state = applyFlashcardGrade(DEFAULT_PROGRESS, 'q_os_f1', 'repeat');
  assert.deepEqual(state.reviewQueueQuestionIds, ['q_os_f1']);
  assert.deepEqual(state.masteredQuestionIds, []);

  state = applyFlashcardGrade(state, 'q_os_f1', 'know');
  assert.deepEqual(state.reviewQueueQuestionIds, []);
  assert.deepEqual(state.masteredQuestionIds, ['q_os_f1']);
});

test('markTopicCompleted updates completion and exclusion lists cleanly', () => {
  let state = markTopicCompleted(DEFAULT_PROGRESS, 'osteology', true, true);
  assert.deepEqual(state.completedTopicIds, ['osteology']);
  assert.deepEqual(state.excludedTopicIds, ['osteology']);

  state = markTopicCompleted(state, 'osteology', false);
  assert.deepEqual(state.completedTopicIds, []);
  assert.deepEqual(state.excludedTopicIds, []);
});

test('computeStudyOverview summarizes progress accurately', () => {
  const progress: StudyProgress = {
    ...DEFAULT_PROGRESS,
    completedTopicIds: ['intro_tissues', 'osteology'],
    masteredQuestionIds: ['q_it_c1', 'q_os_c1'],
    reviewQueueQuestionIds: ['q_nv_f1'],
  };
  const overview = computeStudyOverview(TOPICS, QUIZ_QUESTIONS, TEXTBOOK_DIAGRAMS, progress);
  assert.equal(overview.totalTopics, 10);
  assert.equal(overview.completedTopics, 2);
  assert.equal(overview.completionPercent, 20);
  assert.equal(overview.masteredQuestions, 2);
  assert.equal(overview.reviewQueueCount, 1);
  assert.equal(overview.totalDiagrams, TEXTBOOK_DIAGRAMS.length);
});

test('resolvePublicAsset formats relative paths safely', () => {
  assert.equal(resolvePublicAsset('diagrams/fig02_cell.png'), './diagrams/fig02_cell.png');
  assert.equal(resolvePublicAsset('./diagrams/fig02_cell.png'), './diagrams/fig02_cell.png');
});
