import {
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  Menu,
  Moon,
  ScanSearch,
  Search,
  Sun,
} from 'lucide-react';
import {MotionConfig} from 'motion/react';
import {useCallback, useEffect, useMemo, useState} from 'react';
import {AtlasView} from './components/AtlasView';
import {CheatSheetsView} from './components/CheatSheetsView';
import {GlobalSearchModal} from './components/GlobalSearchModal';
import {InstallOfflineModal} from './components/InstallOfflineModal';
import {NotesView} from './components/NotesView';
import {OnboardingTour} from './components/OnboardingTour';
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
import {DIAGRAM_COMPARISONS, DIAGRAM_HOTSPOTS} from './data/diagramHotspots';
import {CHEAT_SHEET_DRILL_MAP} from './data/interactiveQuestions';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {usePersistentState} from './hooks/usePersistentState';
import {usePWAInstall} from './hooks/usePWAInstall';
import type {
  AppTab,
  CourseFilter,
  CourseId,
  QuestionMode,
  QuizConfig,
  QuizQuestion,
  StudyProgress,
  TopicId,
} from './types/study';
import {
  applyFlashcardGrade,
  computeStudyOverview,
  DEFAULT_PROGRESS,
  markTopicCompleted,
  recordQuestionOutcome,
  toggleItem,
} from './utils/quizEngine';

const ALL_MODES: QuestionMode[] = ['choice', 'flashcard', 'image', 'hotspot', 'match', 'order'];

const DEFAULT_QUIZ_CONFIG: QuizConfig = {
  topicIds: getCourseTopics('pathology').map((t) => t.id),
  modes: ALL_MODES,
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
    'fedyukovich_quiz_config_v3',
    DEFAULT_QUIZ_CONFIG
  );

  const [cheatFilter, setCheatFilter] = useState<TopicId | 'all'>('all');
  const [atlasFilter, setAtlasFilter] = useState<TopicId | 'all'>('all');
  const [externalTopicJump, setExternalTopicJump] = useState<{topicId: TopicId; seq: number} | null>(
    null
  );
  const [externalDiagramJump, setExternalDiagramJump] = useState<{id: string; seq: number} | null>(
    null
  );
  const [pendingQuizLaunch, setPendingQuizLaunch] = useState<{
    id: number;
    questions?: QuizQuestion[];
  } | null>(null);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [onboardingDone, setOnboardingDone] = usePersistentState<boolean>(
    'fedyukovich_onboarding_done_v1',
    false
  );
  const [tourOpen, setTourOpen] = useState<boolean>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return false;
    } catch {
      // ignore
    }
    return !onboardingDone;
  });

  const handleFinishTour = useCallback(
    (markCompleted: boolean) => {
      setTourOpen(false);
      if (markCompleted) {
        setOnboardingDone(true);
      }
    },
    [setOnboardingDone]
  );

  const handleRestartOnboarding = useCallback(() => {
    setInstallModalOpen(false);
    setActiveTab('notes');
    setTourOpen(true);
  }, []);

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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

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

  const handleToggleBookmarkNote = (noteKey: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedNoteKeys: toggleItem(prev.bookmarkedNoteKeys ?? [], noteKey),
    }));
  };

  const handleToggleBookmarkCheatSheet = (id: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedCheatSheetIds: toggleItem(prev.bookmarkedCheatSheetIds ?? [], id),
    }));
  };

  const handleToggleBookmarkQuestion = (questionId: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedQuestionIds: toggleItem(prev.bookmarkedQuestionIds ?? [], questionId),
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
      modes: ALL_MODES,
      excludeCompletedTopics: false,
    });
    setPendingQuizLaunch({id: Date.now()});
    setActiveTab('quiz');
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
      modes: ['image', 'hotspot'],
      excludeCompletedTopics: false,
    });
    setPendingQuizLaunch({id: Date.now()});
    setActiveTab('quiz');
  };

  const handleLaunchDrill = (questionId: string) => {
    const match = ALL_QUESTIONS.find((q) => q.id === questionId);
    if (!match) return;
    setPendingQuizLaunch({id: Date.now(), questions: [match]});
    setActiveTab('quiz');
  };

  const handleToggleMasteredQuestion = (questionId: string) => {
    setProgress((prev) => ({
      ...prev,
      masteredQuestionIds: toggleItem(prev.masteredQuestionIds, questionId),
    }));
  };

  const handleRecordQuestionOutcome = (questionId: string, topicId: TopicId, correct: boolean) => {
    setProgress((prev) => recordQuestionOutcome(prev, questionId, topicId, correct));
  };

  const handleFlashcardGrade = (questionId: string, grade: 'know' | 'repeat', topicId?: TopicId) => {
    setProgress((prev) => applyFlashcardGrade(prev, questionId, grade, topicId));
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
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        {/* Desktop 3-Zone Top Bar & Mobile Compact Header */}
        <header className="sticky top-0 z-30 border-b border-stone-200/90 dark:border-slate-800 bg-[#FAF7F2]/90 dark:bg-[#0B111A]/90 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[52px] md:h-16 flex items-center justify-between gap-2.5">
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
                    data-tour-id={`tab-${tab.id}`}
                    onClick={() => setActiveTab(tab.id)}
                    className={`min-h-[42px] px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap ${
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

            {/* Zone 3: Search, Theme & Menu Trigger */}
            <div data-tour-id="header-menu-tools" className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                aria-label="Поиск по обоим учебникам"
                title="Поиск по обоим учебникам (Ctrl+K)"
                className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl border border-stone-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <Search className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span className="hidden lg:inline text-xs font-medium">Поиск</span>
              </button>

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
                aria-label="Меню: параметры, экран iPhone, резервная копия и обзор"
                className="min-h-[44px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 text-xs font-medium transition-colors"
              >
                <Menu className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span className="hidden sm:inline">Меню</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Workspace */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-24 md:pb-12">
          {activeTab !== 'quiz' && (
            <section
              data-tour-id="course-switch"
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
              allTopics={ALL_TOPICS}
              progress={progress}
              externalTopicJump={externalTopicJump}
              onToggleTopicCompleted={handleToggleTopicCompleted}
              onToggleTopicExcluded={handleToggleTopicExcluded}
              onToggleBookmarkNote={handleToggleBookmarkNote}
              onJumpToCheatSheets={handleJumpToCheatSheets}
              onJumpToAtlas={handleJumpToAtlas}
              onStartTopicQuiz={handleStartTopicQuiz}
              onJumpToRelatedTopic={(targetCourse, targetTopicId) => {
                setActiveCourse(targetCourse);
                setCheatFilter('all');
                setAtlasFilter('all');
                setExternalTopicJump((prev) => ({
                  topicId: targetTopicId,
                  seq: (prev?.seq ?? 0) + 1,
                }));
                setActiveTab('notes');
                window.scrollTo({top: 0, behavior: 'smooth'});
              }}
            />
          )}

          {activeTab === 'cheatsheets' && (
            <CheatSheetsView
              key={activeCourse}
              cheatSheets={courseCheatSheets}
              topics={courseTopics}
              initialTopicFilter={cheatFilter}
              bookmarkedIds={progress.bookmarkedCheatSheetIds ?? []}
              drillMap={CHEAT_SHEET_DRILL_MAP}
              onChangeTopicFilter={setCheatFilter}
              onToggleBookmark={handleToggleBookmarkCheatSheet}
              onLaunchDrill={handleLaunchDrill}
            />
          )}

          {activeTab === 'atlas' && (
            <AtlasView
              key={activeCourse}
              diagrams={courseDiagrams}
              allDiagrams={ALL_DIAGRAMS}
              topics={courseTopics}
              selectedTopicFilter={atlasFilter}
              externalDiagramJump={externalDiagramJump}
              hotspotsByDiagram={DIAGRAM_HOTSPOTS}
              comparisons={DIAGRAM_COMPARISONS}
              onChangeTopicFilter={setAtlasFilter}
              onStartImageQuiz={handleStartImageQuiz}
              onStartTopicQuiz={handleStartTopicQuiz}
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
              pendingLaunch={pendingQuizLaunch}
              onClearPendingLaunch={() => setPendingQuizLaunch(null)}
              onChangeCourseFilter={setQuizCourseFilter}
              onChangeConfig={setQuizConfig}
              onToggleMasteredQuestion={handleToggleMasteredQuestion}
              onToggleBookmarkQuestion={handleToggleBookmarkQuestion}
              onRecordQuestionOutcome={handleRecordQuestionOutcome}
              onFlashcardGrade={handleFlashcardGrade}
              onRecordResult={handleRecordResult}
              onResetMastered={handleResetMastered}
            />
          )}
        </main>

        {/* Mobile Bottom Tab Bar */}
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
                  data-tour-id={`tab-${tab.id}`}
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
          onRestartOnboarding={handleRestartOnboarding}
          isIOS={isIOS}
          isInstalled={isInstalled}
          canPromptNativeInstall={canPromptNativeInstall}
          onNativeInstall={promptNativeInstall}
          isOnline={isOnline}
          offlineReady={offlineReady}
          progress={progress}
          onImportProgress={(next) => setProgress(next)}
        />

        <OnboardingTour
          open={tourOpen}
          onChangeTab={setActiveTab}
          onFinish={handleFinishTour}
        />

        <GlobalSearchModal
          open={searchOpen}
          onClose={() => setSearchOpen(false)}
          onSelectNote={(course, topicId) => {
            setActiveCourse(course);
            setExternalTopicJump((prev) => ({topicId, seq: (prev?.seq ?? 0) + 1}));
            setActiveTab('notes');
          }}
          onSelectCheatSheet={(course, topicId) => {
            setActiveCourse(course);
            setCheatFilter(topicId);
            setActiveTab('cheatsheets');
          }}
          onSelectDiagram={(course, diagramId) => {
            setActiveCourse(course);
            setAtlasFilter('all');
            setExternalDiagramJump((prev) => ({id: diagramId, seq: (prev?.seq ?? 0) + 1}));
            setActiveTab('atlas');
          }}
          onSelectQuestion={(question) => {
            setPendingQuizLaunch({
              id: Date.now(),
              questions: [question],
            });
            setActiveTab('quiz');
          }}
        />
      </div>
    </MotionConfig>
  );
}
