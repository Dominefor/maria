import {CHEAT_SHEETS} from './cheatSheets';
import {TEXTBOOK_DIAGRAMS} from './diagrams';
import {INTERACTIVE_QUESTIONS} from './interactiveQuestions';
import {PATHOLOGY_CHEAT_SHEETS} from './pathologyCheatSheets';
import {PATHOLOGY_DIAGRAMS} from './pathologyDiagrams';
import {PATHOLOGY_QUESTIONS} from './pathologyQuestions';
import {PATHOLOGY_TOPICS} from './pathologyTopics';
import {QUIZ_QUESTIONS} from './questions';
import {TOPICS} from './topics';
import type {
  CheatSheetGroup,
  CourseId,
  QuizQuestion,
  TextbookDiagram,
  TopicSection,
} from '../types/study';

export interface CourseMeta {
  id: CourseId;
  title: string;
  shortTitle: string;
  textbookLabel: string;
  subtitle: string;
}

export const COURSES: Record<CourseId, CourseMeta> = {
  anatomy: {
    id: 'anatomy',
    title: 'Анатомия и физиология человека',
    shortTitle: 'Анатомия',
    textbookLabel: 'Н. И. Федюкович «Анатомия и физиология человека» (2003)',
    subtitle: 'Пройденный курс (1 сессия)',
  },
  pathology: {
    id: 'pathology',
    title: 'Внутренние болезни и патология',
    shortTitle: 'Патология',
    textbookLabel: 'Н. И. Федюкович «Внутренние болезни» (2011)',
    subtitle: 'Текущий курс',
  },
};

export const ALL_TOPICS: TopicSection[] = [
  ...TOPICS.map((t) => ({...t, course: 'anatomy' as const})),
  ...PATHOLOGY_TOPICS.map((t) => ({...t, course: 'pathology' as const})),
];

export const ALL_CHEAT_SHEETS: CheatSheetGroup[] = [
  ...CHEAT_SHEETS.map((c) => ({...c, course: 'anatomy' as const})),
  ...PATHOLOGY_CHEAT_SHEETS.map((c) => ({...c, course: 'pathology' as const})),
];

export const ALL_DIAGRAMS: TextbookDiagram[] = [
  ...TEXTBOOK_DIAGRAMS.map((d) => ({...d, course: 'anatomy' as const})),
  ...PATHOLOGY_DIAGRAMS.map((d) => ({...d, course: 'pathology' as const})),
];

export const ALL_QUESTIONS: QuizQuestion[] = [
  ...QUIZ_QUESTIONS.map((q) => ({...q, course: 'anatomy' as const})),
  ...PATHOLOGY_QUESTIONS.map((q) => ({...q, course: 'pathology' as const})),
  ...INTERACTIVE_QUESTIONS,
];

export function getCourseTopics(course: CourseId): TopicSection[] {
  return ALL_TOPICS.filter((t) => (t.course ?? 'anatomy') === course);
}

export function getCourseCheatSheets(course: CourseId): CheatSheetGroup[] {
  return ALL_CHEAT_SHEETS.filter((c) => (c.course ?? 'anatomy') === course);
}

export function getCourseDiagrams(course: CourseId): TextbookDiagram[] {
  return ALL_DIAGRAMS.filter((d) => (d.course ?? 'anatomy') === course);
}
