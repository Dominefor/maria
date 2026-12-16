import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_CHEAT_SHEETS,
  ALL_DIAGRAMS,
  ALL_QUESTIONS,
  ALL_TOPICS,
  COURSES,
  getCourseCheatSheets,
  getCourseDiagrams,
  getCourseTopics,
} from '../data/catalog.ts';
import {DIAGRAM_COMPARISONS, DIAGRAM_HOTSPOTS} from '../data/diagramHotspots.ts';
import {TEXTBOOK_DIAGRAMS} from '../data/diagrams.ts';
import {CHEAT_SHEET_DRILL_MAP} from '../data/interactiveQuestions.ts';
import {QUIZ_QUESTIONS} from '../data/questions.ts';
import {TOPICS} from '../data/topics.ts';
import type {QuizConfig, StudyProgress} from '../types/study.ts';
import {
  applyFlashcardGrade,
  buildQuickFiveMinuteSession,
  buildQuizSession,
  computeStudyOverview,
  DAY_MS,
  DEFAULT_PROGRESS,
  exportProgressJson,
  filterEligibleQuestions,
  getDueQuestionIds,
  getWeakTopicIds,
  importProgressJson,
  markTopicCompleted,
  recordQuestionOutcome,
  resolvePublicAsset,
} from './quizEngine.ts';

function seededRng(seed = 42): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

test('data integrity: all questions across Anatomy and Pathology are unique, valid, and cover all 21 topics, 41 diagrams, hotspots, match, and order drills', () => {
  assert.ok(COURSES.anatomy.textbookLabel.includes('2003'));
  assert.ok(!COURSES.anatomy.textbookLabel.includes('2020'));
  assert.ok(COURSES.pathology.textbookLabel.includes('2011'));

  const diagramMap = new Map(ALL_DIAGRAMS.map((d) => [d.id, d]));
  const diagramTopicIds = new Set(ALL_DIAGRAMS.map((d) => d.topicId));
  const cheatSheetIds = new Set(ALL_CHEAT_SHEETS.map((c) => c.id));
  const questionMap = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));

  const ids = ALL_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ALL_QUESTIONS.length, 'Question IDs must be unique across both courses');
  assert.ok(ALL_QUESTIONS.length >= 210, 'Should have expanded bank including interactive modes');

  assert.equal(getCourseTopics('anatomy').length, 10);
  assert.equal(getCourseTopics('pathology').length, 11);
  assert.equal(getCourseDiagrams('anatomy').length, 27);
  assert.equal(getCourseDiagrams('pathology').length, 14);
  assert.ok(getCourseCheatSheets('anatomy').length >= 9);
  assert.ok(getCourseCheatSheets('pathology').length >= 7);
  assert.ok(ALL_CHEAT_SHEETS.length >= 16);

  const imageQuestions = ALL_QUESTIONS.filter((q) => q.mode === 'image');
  assert.ok(imageQuestions.length >= 41, 'Should have at least 41 image identification questions');

  const hotspotQuestions = ALL_QUESTIONS.filter((q) => q.mode === 'hotspot');
  const matchQuestions = ALL_QUESTIONS.filter((q) => q.mode === 'match');
  const orderQuestions = ALL_QUESTIONS.filter((q) => q.mode === 'order');
  assert.ok(hotspotQuestions.length >= 16);
  assert.ok(matchQuestions.length >= 12);
  assert.ok(orderQuestions.length >= 8);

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
    if (q.mode === 'image' || q.mode === 'hotspot') {
      assert.ok(q.diagramId, `Question ${q.id} missing diagramId`);
      assert.ok(q.targetNumber, `Question ${q.id} missing targetNumber`);
      const diagram = diagramMap.get(q.diagramId);
      assert.ok(diagram, `Diagram ${q.diagramId} not found for question ${q.id}`);
      const labelExists = diagram.labels.some((l) => l.num === q.targetNumber);
      assert.ok(
        labelExists,
        `Label "${q.targetNumber}" missing in diagram ${q.diagramId} for question ${q.id}`
      );
      if (q.mode === 'image') coveredDiagrams.add(q.diagramId);
    }
    if (q.mode === 'hotspot') {
      assert.ok(q.hotspotTargets && q.hotspotTargets.length >= 2, `Hotspot ${q.id} needs >= 2 targets`);
      assert.ok(
        q.hotspotTargets.some((t) => t.num === q.targetNumber),
        `Hotspot ${q.id} targetNumber ${q.targetNumber} missing from hotspotTargets`
      );
      for (const spot of q.hotspotTargets) {
        assert.ok(spot.x >= 0 && spot.x <= 100 && spot.y >= 0 && spot.y <= 100);
      }
    }
    if (q.mode === 'match') {
      assert.ok(q.pairs && q.pairs.length >= 4, `Match question ${q.id} must have >= 4 pairs`);
      const pairIds = new Set(q.pairs.map((p) => p.id));
      assert.equal(pairIds.size, q.pairs.length, `Duplicate pair IDs in ${q.id}`);
    }
    if (q.mode === 'order') {
      assert.ok(q.orderSteps && q.orderSteps.length >= 4, `Order question ${q.id} must have >= 4 steps`);
    }
  }

  for (const d of ALL_DIAGRAMS) {
    assert.ok(coveredDiagrams.has(d.id), `Diagram ${d.id} has no quiz question`);
    const hotspots = DIAGRAM_HOTSPOTS[d.id];
    assert.ok(hotspots && hotspots.length >= 2, `Diagram ${d.id} must have interactive hotspots in Atlas`);
    for (const spot of hotspots) {
      assert.ok(spot.x >= 0 && spot.x <= 100 && spot.y >= 0 && spot.y <= 100, `Out-of-bounds hotspot on ${d.id}`);
      assert.ok(
        d.labels.some((l) => l.num === spot.num),
        `Hotspot label "${spot.num}" missing in ${d.id}`
      );
    }
  }

  const topicMap = new Map(ALL_TOPICS.map((t) => [t.id, t]));
  for (const topic of ALL_TOPICS) {
    assert.ok(
      topic.relatedTopicIds && topic.relatedTopicIds.length >= 1,
      `Topic ${topic.id} should link to related topics in the other textbook`
    );
    for (const relId of topic.relatedTopicIds) {
      const target = topicMap.get(relId);
      assert.ok(target, `Related topic ${relId} not found for ${topic.id}`);
      assert.notEqual(
        target.course ?? 'anatomy',
        topic.course ?? 'anatomy',
        `Related topic ${relId} for ${topic.id} must belong to the opposite course`
      );
    }
  }

  for (const [diagId, spots] of Object.entries(DIAGRAM_HOTSPOTS)) {
    const diagram = diagramMap.get(diagId);
    assert.ok(diagram, `Hotspot diagram ${diagId} missing from ALL_DIAGRAMS`);
    for (const spot of spots) {
      assert.ok(
        diagram.labels.some((l) => l.num === spot.num),
        `Hotspot label ${spot.num} missing in ${diagId}`
      );
    }
  }

  assert.equal(DIAGRAM_COMPARISONS.length, 6);
  for (const cmp of DIAGRAM_COMPARISONS) {
    assert.ok(diagramMap.has(cmp.normalDiagramId), `Missing normalDiagramId ${cmp.normalDiagramId}`);
    assert.ok(diagramMap.has(cmp.pathologyDiagramId), `Missing pathologyDiagramId ${cmp.pathologyDiagramId}`);
  }

  for (const [csId, qId] of Object.entries(CHEAT_SHEET_DRILL_MAP)) {
    assert.ok(cheatSheetIds.has(csId), `Unknown cheatSheetId ${csId} in CHEAT_SHEET_DRILL_MAP`);
    const q = questionMap.get(qId);
    assert.ok(q && q.mode === 'match', `Linked drill ${qId} must exist and be match mode`);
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

test('Leitner recordQuestionOutcome advances boxes 1->2->3->4, resets on error, and updates due & weak topics', () => {
  const t0 = 1_700_000_000_000;
  let state = recordQuestionOutcome(DEFAULT_PROGRESS, 'q_cv_c1', 'cardiovascular', false, t0);
  assert.equal(state.srsByQuestionId?.q_cv_c1.box, 1);
  assert.equal(state.topicStats?.cardiovascular.answered, 1);
  assert.equal(state.topicStats?.cardiovascular.correct, 0);
  assert.ok(getDueQuestionIds(ALL_QUESTIONS, state, t0).includes('q_cv_c1'));
  assert.deepEqual(getWeakTopicIds(ALL_TOPICS, state), ['cardiovascular']);

  state = recordQuestionOutcome(state, 'q_cv_c1', 'cardiovascular', true, t0);
  assert.equal(state.srsByQuestionId?.q_cv_c1.box, 2);
  assert.equal(state.srsByQuestionId?.q_cv_c1.nextReviewAt, t0 + 1 * DAY_MS);
  assert.ok(!getDueQuestionIds(ALL_QUESTIONS, state, t0).includes('q_cv_c1'));
  assert.ok(getDueQuestionIds(ALL_QUESTIONS, state, t0 + DAY_MS).includes('q_cv_c1'));

  state = recordQuestionOutcome(state, 'q_cv_c1', 'cardiovascular', true, t0 + DAY_MS);
  assert.equal(state.srsByQuestionId?.q_cv_c1.box, 3);
  assert.equal(state.srsByQuestionId?.q_cv_c1.nextReviewAt, t0 + 4 * DAY_MS);

  state = recordQuestionOutcome(state, 'q_cv_c1', 'cardiovascular', true, t0 + 4 * DAY_MS);
  assert.equal(state.srsByQuestionId?.q_cv_c1.box, 4);
  assert.equal(state.srsByQuestionId?.q_cv_c1.nextReviewAt, t0 + 11 * DAY_MS);
});

test('buildQuickFiveMinuteSession builds 8 scoped questions prioritizing due and weak topics', () => {
  const t0 = 1_700_000_000_000;
  let state = recordQuestionOutcome(DEFAULT_PROGRESS, 'q_mt_valves', 'path_diagnostics', false, t0);
  state = recordQuestionOutcome(state, 'q_or_asthma', 'path_respiratory', false, t0);
  const quick = buildQuickFiveMinuteSession(
    ALL_QUESTIONS,
    ALL_TOPICS,
    state,
    'pathology',
    t0,
    seededRng(12),
    8
  );
  assert.equal(quick.length, 8);
  assert.ok(quick.every((q) => (q.course ?? 'anatomy') === 'pathology'));
  const firstTwo = new Set(quick.slice(0, 2).map((q) => q.id));
  assert.deepEqual(firstTwo, new Set(['q_mt_valves', 'q_or_asthma']));
});

test('exportProgressJson and importProgressJson round-trip safely and reject malformed input', () => {
  const sample: StudyProgress = {
    ...DEFAULT_PROGRESS,
    completedTopicIds: ['osteology'],
    masteredQuestionIds: ['q_os_c1'],
    bookmarkedNoteKeys: ['osteology::Отделы скелета'],
  };
  const json = exportProgressJson(sample);
  const restored = importProgressJson(json);
  assert.ok(restored);
  assert.deepEqual(restored.completedTopicIds, ['osteology']);
  assert.deepEqual(restored.masteredQuestionIds, ['q_os_c1']);
  assert.deepEqual(restored.bookmarkedNoteKeys, ['osteology::Отделы скелета']);
  assert.equal(importProgressJson('not json'), null);
  assert.equal(importProgressJson('{}'), null);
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
