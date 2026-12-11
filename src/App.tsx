import {
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  Moon,
  ScanSearch,
  Smartphone,
  Sun,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import {AtlasView} from './components/AtlasView';
import {CheatSheetsView} from './components/CheatSheetsView';
import {InstallOfflineModal} from './components/InstallOfflineModal';
import {NotesView} from './components/NotesView';
import {QuizView} from './components/QuizView';
import {
  ALL_DIAGRAMS,
  ALL_QUESTIONS,
  ALL_TOPICS,
  COURSES,
  getCourseCheatSheets,
  getCourseDiagrams,
  getCourseTopics,
} from './data/catalog';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {usePersistentState} from './hooks/usePersistentState';
import {usePWAInstall} from './hooks/usePWAInstall';
import type {
  AppTab,
  CourseFilter,
  CourseId,
  QuestionMode,
  QuizConfig,
  StudyProgress,
  TopicId,
} from './types/study';
import {
  applyFlashcardGrade,
  computeStudyOverview,
  DEFAULT_PROGRESS,
  markTopicCompleted,
  toggleItem,
} from './utils/quizEngine';

const DEFAULT_QUIZ_CONFIG: QuizConfig = {
  topicIds: getCourseTopics('pathology').map((t) => t.id),
  modes: ['choice', 'flashcard', 'image'],
  questionCount: 10,
  excludeCompletedTopics: true,
  excludeMasteredQuestions: true,
  prioritizeReviewQueue: true,
};

const TABS: {id: AppTab; label: string; mobileLabel: string}[] = [
  {id: 'notes', label: 'Конспекты', mobileLabel: 'Конспекты'},
  {id: 'cheatsheets', label: 'Шпаргалки', mobileLabel: 'Шпаргалки'},
  {id: 'atlas', label: 'Атлас схем', mobileLabel: 'Схемы'},
  {id: 'quiz', label: 'Тесты', mobileLabel: 'Тесты'},
];

const COURSE_IDS: CourseId[] = ['anatomy', 'pathology'];

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('notes');
  const [activeCourse, setActiveCourse] = usePersistentState<CourseId>(
    'fedyukovich_active_course_v1',
    'pathology'
  );
  const [quizCourseFilter, setQuizCourseFilter] = usePersistentState<CourseFilter>(
    'fedyukovich_quiz_course_filter_v1',
    'pathology'
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('fedyukovich_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [progress, setProgress] = usePersistentState<StudyProgress>(
    'fedyukovich_progress_v1',
    DEFAULT_PROGRESS
  );
  const [quizConfig, setQuizConfig] = usePersistentState<QuizConfig>(
    'fedyukovich_quiz_config_v2',
    DEFAULT_QUIZ_CONFIG
  );

  const [cheatFilter, setCheatFilter] = useState<TopicId | 'all'>('all');
  const [atlasFilter, setAtlasFilter] = useState<TopicId | 'all'>('all');
  const [autoLaunchSignal, setAutoLaunchSignal] = useState(0);
  const [installModalOpen, setInstallModalOpen] = useState(false);

  const {isOnline, offlineReady} = useOnlineStatus();
  const {isIOS, isInstalled, canPromptNativeInstall, promptNativeInstall} = usePWAInstall();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('fedyukovich_theme', theme);
    } catch {
      // ignore storage failures
    }
    const meta = document.getElementById('theme-color-meta');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#0B111A' : '#FAF7F2');
    }
  }, [theme]);

  const courseTopics = useMemo(() => getCourseTopics(activeCourse), [activeCourse]);
  const courseCheatSheets = useMemo(() => getCourseCheatSheets(activeCourse), [activeCourse]);
  const courseDiagrams = useMemo(() => getCourseDiagrams(activeCourse), [activeCourse]);
  const courseQuestions = useMemo(
    () => ALL_QUESTIONS.filter((q) => (q.course ?? 'anatomy') === activeCourse),
    [activeCourse]
  );

  const overview = useMemo(
    () => computeStudyOverview(courseTopics, courseQuestions, courseDiagrams, progress),
    [courseTopics, courseQuestions, courseDiagrams, progress]
  );

  const topicCountByCourse = useMemo(
    () => ({
      anatomy: getCourseTopics('anatomy').length,
      pathology: getCourseTopics('pathology').length,
    }),
    []
  );

  const handleSelectCourse = (course: CourseId) => {
    if (course === activeCourse) return;
    setActiveCourse(course);
    setCheatFilter('all');
    setAtlasFilter('all');
  };

  const handleToggleTopicCompleted = (topicId: TopicId) => {
    const currentlyCompleted = progress.completedTopicIds.includes(topicId);
    setProgress((prev) => markTopicCompleted(prev, topicId, !currentlyCompleted, true));
  };

  const handleToggleTopicExcluded = (topicId: TopicId) => {
    setProgress((prev) => ({
      ...prev,
      excludedTopicIds: toggleItem(prev.excludedTopicIds, topicId),
    }));
  };

  const handleJumpToCheatSheets = (topicId: TopicId) => {
    setCheatFilter(topicId);
    setActiveTab('cheatsheets');
  };

  const handleJumpToAtlas = (topicId: TopicId) => {
    setAtlasFilter(topicId);
    setActiveTab('atlas');
  };

  const handleStartTopicQuiz = (topicId: TopicId) => {
    const topicCourse = ALL_TOPICS.find((t) => t.id === topicId)?.course ?? activeCourse;
    setQuizCourseFilter(topicCourse);
    setQuizConfig({
      ...quizConfig,
      topicIds: [topicId],
      modes: ['choice', 'flashcard', 'image'],
      excludeCompletedTopics: false,
    });
    setActiveTab('quiz');
    setAutoLaunchSignal((n) => n + 1);
  };

  const handleStartImageQuiz = (topicId: TopicId | 'all') => {
    const targetCourse =
      topicId === 'all'
        ? activeCourse
        : (ALL_TOPICS.find((t) => t.id === topicId)?.course ?? activeCourse);
    setQuizCourseFilter(targetCourse);
    setQuizConfig({
      ...quizConfig,
      topicIds:
        topicId === 'all' ? getCourseTopics(targetCourse).map((t) => t.id) : [topicId],
      modes: ['image'],
      excludeCompletedTopics: false,
    });
    setActiveTab('quiz');
    setAutoLaunchSignal((n) => n + 1);
  };

  const handleToggleMasteredQuestion = (questionId: string) => {
    setProgress((prev) => ({
      ...prev,
      masteredQuestionIds: toggleItem(prev.masteredQuestionIds, questionId),
    }));
  };

  const handleFlashcardGrade = (questionId: string, grade: 'know' | 'repeat') => {
    setProgress((prev) => applyFlashcardGrade(prev, questionId, grade));
  };

  const handleRecordResult = (
    total: number,
    correct: number,
    modes: QuestionMode[],
    topicIds: TopicId[]
  ) => {
    setProgress((prev) => ({
      ...prev,
      quizHistory: [
        {
          id: `${Date.now()}`,
          dateIso: new Date().toISOString(),
          total,
          correct,
          modes,
          topicIds,
        },
        ...prev.quizHistory,
      ].slice(0, 20),
    }));
  };

  const handleResetMastered = () => {
    setProgress((prev) => ({
      ...prev,
      masteredQuestionIds: [],
    }));
  };

  const activeCourseMeta = COURSES[activeCourse];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Desktop 3-Zone Top Bar & Mobile Compact Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200/90 dark:border-slate-800 bg-[#FAF7F2]/90 dark:bg-[#0B111A]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[52px] md:h-16 flex items-center justify-between gap-3">
          {/* Zone 1: Brand */}
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./icon.svg"
              alt="Логотип пособия"
              className="w-8 h-8 md:w-9 md:h-9 rounded-xl shrink-0"
            />
            <div className="min-w-0">
              <div className="font-serif-editorial text-base md:text-lg font-semibold text-slate-900 dark:text-slate-50 truncate leading-tight">
                <span className="sm:hidden">{activeCourseMeta.shortTitle}</span>
                <span className="hidden sm:inline">{activeCourseMeta.title}</span>
              </div>
              <div className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate">
                {activeCourseMeta.textbookLabel} · пройдено {overview.completedTopics}/
                {overview.totalTopics}
              </div>
            </div>
          </div>

          {/* Zone 2: Desktop Navigation */}
          <nav aria-label="Основные разделы" className="hidden md:flex items-center gap-1">
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[42px] px-4 rounded-xl text-sm font-medium transition-colors ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-700 hover:bg-stone-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme & Offline Install Trigger */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Включить дневную тему' : 'Включить ночную тему'}
              title={theme === 'dark' ? 'Дневная тема' : 'Ночная тема'}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
              <span className="hidden xl:inline text-xs font-medium">
                {theme === 'dark' ? 'День' : 'Ночь'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setInstallModalOpen(true)}
              aria-label="Добавить на экран iPhone и офлайн-режим"
              className="min-h-[44px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
            >
              <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <span className="hidden sm:inline">На iPhone</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-24 md:pb-12">
        {activeTab !== 'quiz' && (
          <section
            aria-label="Выбор учебника и курса"
            className="mb-5 rounded-2xl border border-stone-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 p-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 shadow-sm"
          >
            {COURSE_IDS.map((courseId) => {
              const meta = COURSES[courseId];
              const isSelected = activeCourse === courseId;
              return (
                <button
                  key={courseId}
                  type="button"
                  onClick={() => handleSelectCourse(courseId)}
                  aria-pressed={isSelected}
                  className={`min-h-[48px] rounded-xl px-4 py-2 text-left transition-colors flex items-center justify-between gap-3 ${
                    isSelected
                      ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-sm'
                      : 'text-slate-700 hover:bg-stone-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold leading-tight truncate">
                      <span className="sm:hidden">{meta.shortTitle}</span>
                      <span className="hidden sm:inline">{meta.title}</span>
                    </span>
                    <span
                      className={`block text-xs mt-0.5 truncate ${
                        isSelected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      <span className="sm:hidden">{meta.subtitle}</span>
                      <span className="hidden sm:inline">{meta.textbookLabel}</span>
                    </span>
                  </span>
                  <span
                    className={`shrink-0 text-xs font-mono-tabular px-2 py-1 rounded-lg ${
                      isSelected
                        ? 'bg-white/15 text-white'
                        : 'bg-stone-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {topicCountByCourse[courseId]} тем
                  </span>
                </button>
              );
            })}
          </section>
        )}

        {activeTab === 'notes' && (
          <NotesView
            key={activeCourse}
            topics={courseTopics}
            progress={progress}
            onToggleTopicCompleted={handleToggleTopicCompleted}
            onToggleTopicExcluded={handleToggleTopicExcluded}
            onJumpToCheatSheets={handleJumpToCheatSheets}
            onJumpToAtlas={handleJumpToAtlas}
            onStartTopicQuiz={handleStartTopicQuiz}
          />
        )}

        {activeTab === 'cheatsheets' && (
          <CheatSheetsView
            key={activeCourse}
            cheatSheets={courseCheatSheets}
            topics={courseTopics}
            initialTopicFilter={cheatFilter}
            onChangeTopicFilter={setCheatFilter}
          />
        )}

        {activeTab === 'atlas' && (
          <AtlasView
            key={activeCourse}
            diagrams={courseDiagrams}
            topics={courseTopics}
            selectedTopicFilter={atlasFilter}
            onChangeTopicFilter={setAtlasFilter}
            onStartImageQuiz={handleStartImageQuiz}
          />
        )}

        {activeTab === 'quiz' && (
          <QuizView
            topics={ALL_TOPICS}
            questions={ALL_QUESTIONS}
            diagrams={ALL_DIAGRAMS}
            progress={progress}
            config={quizConfig}
            courseFilter={quizCourseFilter}
            onChangeCourseFilter={setQuizCourseFilter}
            onChangeConfig={setQuizConfig}
            onToggleMasteredQuestion={handleToggleMasteredQuestion}
            onFlashcardGrade={handleFlashcardGrade}
            onRecordResult={handleRecordResult}
            onResetMastered={handleResetMastered}
            autoLaunchSignal={autoLaunchSignal}
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar (Thumb Zone, total sticky <= 14% of 844px) */}
      <nav
        aria-label="Мобильная навигация"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-stone-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-[56px]">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            const Icon =
              tab.id === 'notes'
                ? BookOpen
                : tab.id === 'cheatsheets'
                  ? FileSpreadsheet
                  : tab.id === 'atlas'
                    ? ScanSearch
                    : CheckSquare;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                  active
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] leading-none">{tab.mobileLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <InstallOfflineModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        isIOS={isIOS}
        isInstalled={isInstalled}
        canPromptNativeInstall={canPromptNativeInstall}
        onNativeInstall={promptNativeInstall}
        isOnline={isOnline}
        offlineReady={offlineReady}
      />
    </div>
  );
}
