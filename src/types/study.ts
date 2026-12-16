export type CourseId = 'anatomy' | 'pathology';

export type CourseFilter = CourseId | 'all';

export type TopicId =
  | 'intro_tissues'
  | 'osteology'
  | 'myology'
  | 'digestive'
  | 'respiratory'
  | 'urinary_repro'
  | 'metabolism_endocrine'
  | 'cardiovascular'
  | 'nervous'
  | 'sensory'
  | 'path_intro'
  | 'path_diagnostics'
  | 'path_respiratory'
  | 'path_cardiovascular'
  | 'path_digestive'
  | 'path_renal'
  | 'path_hematology'
  | 'path_endocrine'
  | 'path_musculoskeletal'
  | 'path_allergy'
  | 'path_radiation';

export type QuestionMode = 'choice' | 'flashcard' | 'image' | 'hotspot' | 'match' | 'order';

export type AppTab = 'notes' | 'cheatsheets' | 'atlas' | 'quiz';

export interface SummaryBlock {
  heading: string;
  bullets: string[];
  memoryHook?: string;
}

export interface TopicSection {
  id: TopicId;
  course?: CourseId;
  order: number;
  title: string;
  shortTitle: string;
  pagesRange: string;
  summaryLead: string;
  keyPoints: SummaryBlock[];
  pathologyBridge: string;
  relatedTopicIds?: TopicId[];
}

export interface CheatSheetItem {
  term: string;
  latin?: string;
  value: string;
  note?: string;
}

export interface CheatSheetGroup {
  id: string;
  course?: CourseId;
  topicId: TopicId;
  title: string;
  subtitle: string;
  pagesRef: string;
  kind: 'table' | 'cards';
  columns?: string[];
  rows?: string[][];
  items?: CheatSheetItem[];
}

export interface DiagramLabel {
  num: string;
  name: string;
  partGroup?: string;
}

export interface DiagramHotspot {
  num: string;
  x: number;
  y: number;
}

export interface DiagramComparison {
  id: string;
  title: string;
  subtitle: string;
  normalDiagramId: string;
  pathologyDiagramId: string;
  normalSummary: string;
  pathologySummary: string;
  sourceRef: string;
}

export interface TextbookDiagram {
  id: string;
  course?: CourseId;
  topicId: TopicId;
  figureNumber: string;
  title: string;
  pdfPage: number;
  imagePath: string;
  note?: string;
  labels: DiagramLabel[];
}

export interface MatchPair {
  id: string;
  left: string;
  right: string;
}

export interface QuizQuestion {
  id: string;
  course?: CourseId;
  topicId: TopicId;
  mode: QuestionMode;
  prompt: string;
  options?: string[];
  correctIndex?: number;
  answerText: string;
  explanation: string;
  diagramId?: string;
  targetNumber?: string;
  hotspotTargets?: DiagramHotspot[];
  pairs?: MatchPair[];
  orderSteps?: string[];
  sourceRef: string;
}

export interface QuizHistoryEntry {
  id: string;
  dateIso: string;
  total: number;
  correct: number;
  modes: QuestionMode[];
  topicIds: TopicId[];
}

export interface SrsCardState {
  box: 1 | 2 | 3 | 4;
  nextReviewAt: number;
  seen: number;
  correct: number;
}

export interface StudyProgress {
  completedTopicIds: TopicId[];
  excludedTopicIds: TopicId[];
  masteredQuestionIds: string[];
  reviewQueueQuestionIds: string[];
  quizHistory: QuizHistoryEntry[];
  srsByQuestionId?: Record<string, SrsCardState>;
  topicStats?: Record<string, {answered: number; correct: number}>;
  bookmarkedNoteKeys?: string[];
  bookmarkedCheatSheetIds?: string[];
  bookmarkedQuestionIds?: string[];
}

export interface QuizConfig {
  topicIds: TopicId[];
  modes: QuestionMode[];
  questionCount: number;
  excludeCompletedTopics: boolean;
  excludeMasteredQuestions: boolean;
  prioritizeReviewQueue: boolean;
}
