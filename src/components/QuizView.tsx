import {
  ArrowLeft,
  ArrowUpDown,
  Bookmark,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crosshair,
  EyeOff,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Link2,
  ListOrdered,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {motion, useMotionValue, useTransform} from 'motion/react';
import {useEffect, useMemo, useState} from 'react';
import type {
  CourseFilter,
  MatchPair,
  QuestionMode,
  QuizConfig,
  QuizQuestion,
  StudyProgress,
  TextbookDiagram,
  TopicId,
  TopicSection,
} from '../types/study';
import {
  buildQuickFiveMinuteSession,
  buildQuizSession,
  filterEligibleQuestions,
  getDueQuestionIds,
  getWeakTopicIds,
  resolvePublicAsset,
  shuffleWithRng,
  toggleItem,
} from '../utils/quizEngine';

interface QuizViewProps {
  topics: TopicSection[];
  questions: QuizQuestion[];
  diagrams: TextbookDiagram[];
  progress: StudyProgress;
  config: QuizConfig;
  courseFilter: CourseFilter;
  pendingLaunch?: {id: number; questions?: QuizQuestion[]} | null;
  onClearPendingLaunch?: () => void;
  onChangeCourseFilter: (filter: CourseFilter) => void;
  onChangeConfig: (next: QuizConfig) => void;
  onToggleMasteredQuestion: (questionId: string) => void;
  onToggleBookmarkQuestion: (questionId: string) => void;
  onRecordQuestionOutcome: (questionId: string, topicId: TopicId, correct: boolean) => void;
  onFlashcardGrade: (questionId: string, grade: 'know' | 'repeat', topicId?: TopicId) => void;
  onRecordResult: (total: number, correct: number, modes: QuestionMode[], topicIds: TopicId[]) => void;
  onResetMastered: () => void;
}

interface SessionAnswer {
  questionId: string;
  correct: boolean;
  selectedOption?: number;
}

const MODE_LABELS: Record<QuestionMode, {title: string; desc: string}> = {
  choice: {
    title: 'С вариантами ответов',
    desc: 'Выбор 1 верного из 4 вариантов с разбором по учебнику',
  },
  flashcard: {
    title: '3D-карточки (свайп)',
    desc: 'Переверните карточку по клику или смахните влево / вправо',
  },
  image: {
    title: 'По схемам (тест)',
    desc: 'Определите структуру по цифре или ЭКГ-кривую из 4 вариантов',
  },
  hotspot: {
    title: 'Покажи на схеме',
    desc: 'Найдите и нажмите нужное место прямо на рисунке учебника',
  },
  match: {
    title: 'Собери пары',
    desc: 'Соедините термин с нормой, симптомом, диетой или нервом',
  },
  order: {
    title: 'Собери алгоритм',
    desc: 'Выстройте по порядку этапы неотложной помощи или процесса',
  },
};

interface TactileFlashcardProps {
  question: QuizQuestion;
  flipped: boolean;
  onFlip: () => void;
  onSwipeDecision: (grade: 'know' | 'repeat') => void;
}

function TactileFlashcard({
  question,
  flipped,
  onFlip,
  onSwipeDecision,
}: TactileFlashcardProps) {
  const dragX = useMotionValue(0);
  const rotateZ = useTransform(dragX, [-160, 0, 160], [-6, 0, 6]);
  const repeatOpacity = useTransform(dragX, [-120, -35, 0], [1, 0.35, 0]);
  const knowOpacity = useTransform(dragX, [0, 35, 120], [0, 0.35, 1]);

  return (
    <div className="mt-5 select-none">
      <div className="perspective-1200">
        <motion.div
          style={{x: dragX, rotate: rotateZ}}
          drag="x"
          dragConstraints={{left: 0, right: 0}}
          dragElastic={0.42}
          onDragEnd={(_, info) => {
            if (info.offset.x > 95) {
              onSwipeDecision('know');
            } else if (info.offset.x < -95) {
              onSwipeDecision('repeat');
            }
          }}
          className="relative cursor-grab active:cursor-grabbing touch-pan-y"
        >
          {/* Swipe directional hints */}
          <motion.div
            style={{opacity: repeatOpacity}}
            className="pointer-events-none absolute top-3 left-3 z-20 rounded-xl bg-amber-600 text-white px-3 py-1 text-xs font-semibold shadow-sm"
          >
            ← Повторить
          </motion.div>
          <motion.div
            style={{opacity: knowOpacity}}
            className="pointer-events-none absolute top-3 right-3 z-20 rounded-xl bg-teal-700 text-white px-3 py-1 text-xs font-semibold shadow-sm"
          >
            Знаю →
          </motion.div>

          {/* 3D Flip container */}
          <motion.div
            animate={{rotateY: flipped ? 180 : 0}}
            transition={{duration: 0.34, ease: [0.22, 1, 0.36, 1]}}
            onClick={onFlip}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onFlip();
              }
            }}
            aria-label={flipped ? 'Показать вопрос' : 'Перевернуть карточку и увидеть ответ'}
            className="preserve-3d grid w-full min-h-[240px] cursor-pointer"
          >
            {/* Front Face */}
            <div
              aria-hidden={flipped}
              className={`col-start-1 row-start-1 backface-hidden rotate-y-0 rounded-3xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 p-6 sm:p-8 flex flex-col justify-between min-h-[240px] transition-opacity duration-150 ${
                flipped ? 'opacity-0 pointer-events-none' : 'opacity-100'
              }`}
            >
              <div className="text-xs font-mono-tabular uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Вопрос для самопроверки · нажмите, чтобы перевернуть
              </div>
              <h2 className="my-4 font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                {question.prompt}
              </h2>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Сначала сформулируйте ответ вслух или про себя, затем переверните карточку.
              </div>
            </div>

            {/* Back Face */}
            <div
              aria-hidden={!flipped}
              className={`col-start-1 row-start-1 backface-hidden rotate-y-180 rounded-3xl border border-teal-300 dark:border-teal-800 bg-[#F0FDF9] dark:bg-[#0D2626] p-6 sm:p-8 flex flex-col justify-between min-h-[240px] transition-opacity duration-150 ${
                flipped ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
            >
              <div>
                <div className="text-xs font-mono-tabular uppercase tracking-wider font-semibold text-teal-800 dark:text-teal-300">
                  Эталонный ответ
                </div>
                <p className="mt-2.5 text-base sm:text-lg font-semibold leading-relaxed text-slate-900 dark:text-slate-50">
                  {question.answerText}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                  {question.explanation}
                </p>
              </div>
              <div className="mt-4 text-xs text-teal-800/80 dark:text-teal-300/80">
                Смахните вправо («Знаю») или влево («Повторить»), либо нажмите кнопку ниже.
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {!flipped ? (
        <button
          type="button"
          onClick={onFlip}
          className="mt-4 w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
        >
          Перевернуть карточку
        </button>
      ) : (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onSwipeDecision('repeat')}
            className="min-h-[48px] px-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-950/70 text-amber-950 dark:text-amber-200 text-sm font-medium transition-colors"
          >
            ← Повторить позже (в очередь)
          </button>
          <button
            type="button"
            onClick={() => onSwipeDecision('know')}
            className="min-h-[48px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
          >
            Знаю (продвинуть по повторению) →
          </button>
        </div>
      )}
    </div>
  );
}

export function QuizView({
  topics,
  questions,
  diagrams,
  progress,
  config,
  courseFilter,
  pendingLaunch,
  onClearPendingLaunch,
  onChangeCourseFilter,
  onChangeConfig,
  onToggleMasteredQuestion,
  onToggleBookmarkQuestion,
  onRecordQuestionOutcome,
  onFlashcardGrade,
  onRecordResult,
  onResetMastered,
}: QuizViewProps) {
  const [stage, setStage] = useState<'builder' | 'active' | 'summary'>('builder');
  const [sessionQuestions, setSessionQuestions] = useState<QuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [cardFlipped, setCardFlipped] = useState(false);
  const [answers, setAnswers] = useState<SessionAnswer[]>([]);

  // Hotspot state
  const [selectedHotspotNum, setSelectedHotspotNum] = useState<string | null>(null);

  // Match-pairs state
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedPairIds, setMatchedPairIds] = useState<string[]>([]);
  const [matchErrorPair, setMatchErrorPair] = useState<{leftId: string; rightId: string} | null>(
    null
  );
  const [matchMistakes, setMatchMistakes] = useState(0);
  const [matchCompleted, setMatchCompleted] = useState(false);

  // Order-steps state
  const [placedSteps, setPlacedSteps] = useState<string[]>([]);
  const [orderChecked, setOrderChecked] = useState(false);

  const topicMap = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const diagramMap = useMemo(() => new Map(diagrams.map((d) => [d.id, d])), [diagrams]);

  const anatomyTopics = useMemo(
    () => topics.filter((t) => (t.course ?? 'anatomy') === 'anatomy'),
    [topics]
  );
  const pathologyTopics = useMemo(
    () => topics.filter((t) => (t.course ?? 'anatomy') === 'pathology'),
    [topics]
  );

  const visibleTopics = useMemo(() => {
    if (courseFilter === 'anatomy') return anatomyTopics;
    if (courseFilter === 'pathology') return pathologyTopics;
    return topics;
  }, [courseFilter, anatomyTopics, pathologyTopics, topics]);

  const handleSelectCourseFilter = (nextFilter: CourseFilter) => {
    onChangeCourseFilter(nextFilter);
    if (nextFilter === 'all') return;
    const targetTopics = nextFilter === 'anatomy' ? anatomyTopics : pathologyTopics;
    const targetSet = new Set(targetTopics.map((t) => t.id));
    const kept = config.topicIds.filter((id) => targetSet.has(id));
    onChangeConfig({
      ...config,
      topicIds: kept.length > 0 ? kept : targetTopics.map((t) => t.id),
    });
  };

  const effectiveConfig = useMemo<QuizConfig>(() => {
    if (courseFilter === 'all') return config;
    const allowedSet = new Set(visibleTopics.map((t) => t.id));
    return {
      ...config,
      topicIds: config.topicIds.filter((id) => allowedSet.has(id)),
    };
  }, [config, courseFilter, visibleTopics]);

  const eligibleQuestions = useMemo(
    () => filterEligibleQuestions(questions, effectiveConfig, progress),
    [questions, effectiveConfig, progress]
  );

  const dueQuestionIds = useMemo(() => {
    const scopedTopics = new Set(visibleTopics.map((t) => t.id));
    const scopedPool = questions.filter((q) => scopedTopics.has(q.topicId));
    return getDueQuestionIds(scopedPool, progress);
  }, [questions, visibleTopics, progress]);

  const weakTopicIds = useMemo(
    () => getWeakTopicIds(visibleTopics, progress),
    [visibleTopics, progress]
  );

  const bookmarkedQuestions = useMemo(() => {
    const set = new Set(progress.bookmarkedQuestionIds ?? []);
    return questions.filter((q) => set.has(q.id));
  }, [questions, progress.bookmarkedQuestionIds]);

  const countByTopic = useMemo(() => {
    const counts = new Map<TopicId, number>();
    for (const q of questions) {
      if (config.modes.includes(q.mode)) {
        counts.set(q.topicId, (counts.get(q.topicId) ?? 0) + 1);
      }
    }
    return counts;
  }, [questions, config.modes]);

  const resetQuestionLocalState = () => {
    setSelectedOption(null);
    setCardFlipped(false);
    setSelectedHotspotNum(null);
    setSelectedLeftId(null);
    setMatchedPairIds([]);
    setMatchErrorPair(null);
    setMatchMistakes(0);
    setMatchCompleted(false);
    setPlacedSteps([]);
    setOrderChecked(false);
  };

  const startSession = (customQuestions?: QuizQuestion[]) => {
    const built = customQuestions ?? buildQuizSession(questions, effectiveConfig, progress);
    if (built.length === 0) return;
    setSessionQuestions(built);
    setCurrentIndex(0);
    setAnswers([]);
    resetQuestionLocalState();
    setStage('active');
  };

  useEffect(() => {
    if (!pendingLaunch) return;
    startSession(pendingLaunch.questions);
    onClearPendingLaunch?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingLaunch]);

  const currentQuestion = sessionQuestions[currentIndex];
  const currentDiagram =
    currentQuestion?.diagramId ? diagramMap.get(currentQuestion.diagramId) : undefined;

  // Deterministic shuffled right-hand column for Match mode
  const shuffledMatchColumns = useMemo(() => {
    if (currentQuestion?.mode !== 'match' || !currentQuestion.pairs) {
      return {left: [] as MatchPair[], right: [] as MatchPair[]};
    }
    let seed = 17;
    for (let i = 0; i < currentQuestion.id.length; i++) {
      seed = (seed * 31 + currentQuestion.id.charCodeAt(i)) % 999983;
    }
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    return {
      left: [...currentQuestion.pairs],
      right: shuffleWithRng(currentQuestion.pairs, rng),
    };
  }, [currentQuestion]);

  // Deterministic shuffled pool for Order mode
  const shuffledOrderPool = useMemo(() => {
    if (currentQuestion?.mode !== 'order' || !currentQuestion.orderSteps) {
      return [] as string[];
    }
    let seed = 53;
    for (let i = 0; i < currentQuestion.id.length; i++) {
      seed = (seed * 31 + currentQuestion.id.charCodeAt(i)) % 999983;
    }
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const shuffled = shuffleWithRng(currentQuestion.orderSteps, rng);
    // Avoid accidentally starting in exact solved order
    if (
      shuffled.length > 1 &&
      shuffled.every((s, idx) => s === currentQuestion.orderSteps?.[idx])
    ) {
      [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
    }
    return shuffled;
  }, [currentQuestion]);

  const finishOrNext = (nextAnswers: SessionAnswer[]) => {
    if (currentIndex + 1 < sessionQuestions.length) {
      setCurrentIndex((i) => i + 1);
      resetQuestionLocalState();
    } else {
      const correctCount = nextAnswers.filter((a) => a.correct).length;
      const usedModes = Array.from(new Set(sessionQuestions.map((q) => q.mode)));
      const usedTopics = Array.from(new Set(sessionQuestions.map((q) => q.topicId)));
      onRecordResult(sessionQuestions.length, correctCount, usedModes, usedTopics);
      setStage('summary');
    }
  };

  const handleSelectOption = (optIdx: number) => {
    if (selectedOption !== null || !currentQuestion) return;
    setSelectedOption(optIdx);
    const isCorrect = optIdx === currentQuestion.correctIndex;
    onRecordQuestionOutcome(currentQuestion.id, currentQuestion.topicId, isCorrect);
    setAnswers((prev) => [
      ...prev,
      {questionId: currentQuestion.id, correct: isCorrect, selectedOption: optIdx},
    ]);
  };

  const handleFlashcardDecision = (grade: 'know' | 'repeat') => {
    if (!currentQuestion) return;
    onFlashcardGrade(currentQuestion.id, grade, currentQuestion.topicId);
    const nextAnswers = [
      ...answers,
      {questionId: currentQuestion.id, correct: grade === 'know'},
    ];
    setAnswers(nextAnswers);
    finishOrNext(nextAnswers);
  };

  const handleSelectHotspot = (num: string) => {
    if (selectedHotspotNum !== null || !currentQuestion) return;
    setSelectedHotspotNum(num);
    const isCorrect = num === currentQuestion.targetNumber;
    onRecordQuestionOutcome(currentQuestion.id, currentQuestion.topicId, isCorrect);
    setAnswers((prev) => [...prev, {questionId: currentQuestion.id, correct: isCorrect}]);
  };

  const handleSelectMatchRight = (rightPairId: string) => {
    if (!currentQuestion?.pairs || !selectedLeftId || matchCompleted) return;
    if (matchedPairIds.includes(rightPairId)) return;

    if (selectedLeftId === rightPairId) {
      const nextMatched = [...matchedPairIds, rightPairId];
      setMatchedPairIds(nextMatched);
      setSelectedLeftId(null);
      setMatchErrorPair(null);
      if (nextMatched.length === currentQuestion.pairs.length) {
        setMatchCompleted(true);
        const passed = matchMistakes <= 1;
        onRecordQuestionOutcome(currentQuestion.id, currentQuestion.topicId, passed);
        setAnswers((prev) => [...prev, {questionId: currentQuestion.id, correct: passed}]);
      }
    } else {
      setMatchMistakes((m) => m + 1);
      setMatchErrorPair({leftId: selectedLeftId, rightId: rightPairId});
      window.setTimeout(() => {
        setMatchErrorPair(null);
      }, 550);
    }
  };

  const handleCheckOrder = () => {
    if (!currentQuestion?.orderSteps || orderChecked) return;
    if (placedSteps.length !== currentQuestion.orderSteps.length) return;
    const isCorrect = currentQuestion.orderSteps.every((step, idx) => placedSteps[idx] === step);
    setOrderChecked(true);
    onRecordQuestionOutcome(currentQuestion.id, currentQuestion.topicId, isCorrect);
    setAnswers((prev) => [...prev, {questionId: currentQuestion.id, correct: isCorrect}]);
  };

  const movePlacedStep = (index: number, delta: number) => {
    if (orderChecked) return;
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= placedSteps.length) return;
    const copy = [...placedSteps];
    [copy[index], copy[nextIndex]] = [copy[nextIndex], copy[index]];
    setPlacedSteps(copy);
  };

  if (stage === 'active' && currentQuestion) {
    const isMastered = progress.masteredQuestionIds.includes(currentQuestion.id);
    const isBookmarked = (progress.bookmarkedQuestionIds ?? []).includes(currentQuestion.id);
    const topic = topicMap.get(currentQuestion.topicId);
    const pct = Math.round(((currentIndex + 1) / sessionQuestions.length) * 100);

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Session progress header */}
        <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-4 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStage('builder')}
            className="min-h-[44px] px-3 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Выйти
          </button>

          <div className="flex-1 max-w-md min-w-0">
            <div className="flex justify-between text-xs font-mono-tabular text-slate-500 dark:text-slate-400 mb-1.5">
              <span>
                Вопрос {currentIndex + 1} из {sessionQuestions.length}
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-2 rounded-full bg-stone-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-teal-700 dark:bg-teal-500 transition-all duration-300"
                style={{width: `${pct}%`}}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onToggleBookmarkQuestion(currentQuestion.id)}
              aria-label={isBookmarked ? 'Убрать вопрос из избранного' : 'Сохранить вопрос в избранное'}
              title={isBookmarked ? 'В избранном' : 'В избранное к экзамену'}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
                isBookmarked
                  ? 'bg-amber-50 border-amber-300 text-amber-600 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-400'
                  : 'bg-[#FAF7F2] border-stone-200 text-slate-500 hover:bg-stone-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onToggleMasteredQuestion(currentQuestion.id)}
              title="Исключать этот вопрос в будущих тестах"
              className={`min-h-[44px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                isMastered
                  ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200'
                  : 'bg-[#FAF7F2] border-stone-200 text-slate-700 hover:bg-stone-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{isMastered ? 'Усвоено' : 'Усвоено (скрыть)'}</span>
            </button>
          </div>
        </div>

        {/* Question card */}
        <div className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-8 shadow-sm">
          <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {topic?.course === 'pathology' ? 'Патология' : 'Анатомия'} · {topic?.shortTitle} ·{' '}
            {MODE_LABELS[currentQuestion.mode].title} · {currentQuestion.sourceRef}
          </div>

          {currentQuestion.mode === 'hotspot' && currentDiagram && currentQuestion.hotspotTargets ? (
            <div className="mt-4 space-y-5">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300 mb-1.5">
                  Нажмите нужную точку прямо на схеме
                </div>
                <h2 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  {currentQuestion.prompt}
                </h2>
              </div>

              <div className="rounded-2xl bg-[#FAF7F2] border border-stone-200 dark:border-slate-700 p-3 flex flex-col items-center">
                <div className="relative inline-block max-w-full">
                  <img
                    src={resolvePublicAsset(currentDiagram.imagePath)}
                    alt={currentDiagram.title}
                    className="block max-h-[460px] w-auto max-w-full h-auto object-contain select-none"
                  />
                  {currentQuestion.hotspotTargets.map((spot) => {
                    const answered = selectedHotspotNum !== null;
                    const isTarget = spot.num === currentQuestion.targetNumber;
                    const isPicked = spot.num === selectedHotspotNum;
                    let pinClass =
                      'bg-white/95 text-teal-900 border-teal-700 hover:scale-115 hover:bg-teal-700 hover:text-white';
                    if (answered) {
                      if (isTarget) {
                        pinClass =
                          'bg-emerald-600 text-white border-white scale-125 ring-4 ring-emerald-500/40 z-20';
                      } else if (isPicked) {
                        pinClass =
                          'bg-rose-600 text-white border-white scale-115 ring-4 ring-rose-500/40 z-20';
                      } else {
                        pinClass = 'bg-white/80 text-slate-500 border-stone-400 opacity-70';
                      }
                    }
                    return (
                      <button
                        key={spot.num}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectHotspot(spot.num)}
                        aria-label={answered ? `Точка ${spot.num}` : 'Выбрать точку на схеме'}
                        style={{left: `${spot.x}%`, top: `${spot.y}%`}}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[28px] h-[28px] px-1.5 rounded-full font-mono-tabular text-xs font-bold border shadow-md transition-all flex items-center justify-center ${pinClass}`}
                      >
                        {answered ? spot.num : '?'}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 text-xs text-slate-600 font-mono-tabular text-center">
                  {currentDiagram.figureNumber}. {currentDiagram.title}
                </div>
              </div>

              {selectedHotspotNum !== null && (
                <div className="rounded-2xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950/70 p-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {selectedHotspotNum === currentQuestion.targetNumber
                      ? 'Верно!'
                      : `Не совсем — правильная метка «${currentQuestion.targetNumber}»`}
                  </div>
                  <div className="mt-1 text-sm font-medium text-teal-800 dark:text-teal-300">
                    {currentQuestion.answerText}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() => finishOrNext(answers)}
                    className="mt-4 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                  >
                    {currentIndex + 1 < sessionQuestions.length
                      ? 'Следующий вопрос →'
                      : 'Показать итоги'}
                  </button>
                </div>
              )}
            </div>
          ) : currentQuestion.mode === 'match' && currentQuestion.pairs ? (
            <div className="mt-4 space-y-5">
              <div>
                <h2 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  {currentQuestion.prompt}
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Нажмите элемент слева, затем подходящее значение справа. Собрано{' '}
                  {matchedPairIds.length} из {currentQuestion.pairs.length} · ошибок: {matchMistakes}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-2">
                  {shuffledMatchColumns.left.map((pair) => {
                    const isMatched = matchedPairIds.includes(pair.id);
                    const isSelected = selectedLeftId === pair.id;
                    const isError = matchErrorPair?.leftId === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={isMatched || matchCompleted}
                        onClick={() => setSelectedLeftId((prev) => (prev === pair.id ? null : pair.id))}
                        className={`w-full min-h-[50px] text-left rounded-2xl px-4 py-2.5 border text-sm font-medium flex items-center justify-between gap-2 transition-colors ${
                          isMatched
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200'
                            : isError
                              ? 'bg-rose-50 border-rose-500 text-rose-900 dark:bg-rose-950/50 dark:border-rose-500 dark:text-rose-200'
                              : isSelected
                                ? 'bg-teal-700 border-teal-700 text-white shadow-sm'
                                : 'bg-[#FAF7F2] border-stone-200 text-slate-900 hover:bg-stone-100 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-100'
                        }`}
                      >
                        <span>{pair.left}</span>
                        {isMatched && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2">
                  {shuffledMatchColumns.right.map((pair) => {
                    const isMatched = matchedPairIds.includes(pair.id);
                    const isError = matchErrorPair?.rightId === pair.id;
                    return (
                      <button
                        key={pair.id}
                        type="button"
                        disabled={isMatched || matchCompleted || !selectedLeftId}
                        onClick={() => handleSelectMatchRight(pair.id)}
                        className={`w-full min-h-[50px] text-left rounded-2xl px-4 py-2.5 border text-sm flex items-center justify-between gap-2 transition-colors ${
                          isMatched
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-700 dark:text-emerald-200'
                            : isError
                              ? 'bg-rose-50 border-rose-500 text-rose-900 dark:bg-rose-950/50 dark:border-rose-500 dark:text-rose-200'
                              : selectedLeftId
                                ? 'bg-white border-teal-300 text-slate-900 hover:bg-teal-50/70 dark:bg-slate-900 dark:border-teal-700 dark:text-slate-100'
                                : 'bg-[#FAF7F2]/70 border-stone-200 text-slate-700 dark:bg-slate-950/40 dark:border-slate-800 dark:text-slate-300'
                        }`}
                      >
                        <span>{pair.right}</span>
                        {isMatched && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {matchCompleted && (
                <div className="rounded-2xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950/70 p-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {matchMistakes === 0
                      ? 'Безошибочно!'
                      : matchMistakes === 1
                        ? 'Все пары собраны (1 промах — зачтено)'
                        : `Пары собраны (ошибок: ${matchMistakes} — стоит повторить)`}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() => finishOrNext(answers)}
                    className="mt-4 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                  >
                    {currentIndex + 1 < sessionQuestions.length
                      ? 'Следующий вопрос →'
                      : 'Показать итоги'}
                  </button>
                </div>
              )}
            </div>
          ) : currentQuestion.mode === 'order' && currentQuestion.orderSteps ? (
            <div className="mt-4 space-y-5">
              <div>
                <h2 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  {currentQuestion.prompt}
                </h2>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                  Нажимайте на шаги снизу по порядку от 1 до {currentQuestion.orderSteps.length}. Чтобы убрать шаг, нажмите на него в верхнем списке.
                </p>
              </div>

              {/* Placed steps sequence */}
              <div className="space-y-2">
                {currentQuestion.orderSteps.map((expectedStep, slotIdx) => {
                  const placed = placedSteps[slotIdx];
                  const slotCorrect = orderChecked && placed === expectedStep;
                  const slotWrong = orderChecked && placed !== expectedStep;
                  return (
                    <div
                      key={slotIdx}
                      className={`min-h-[48px] rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${
                        slotCorrect
                          ? 'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/50 dark:border-emerald-600 dark:text-emerald-100'
                          : slotWrong
                            ? 'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-950/50 dark:border-rose-600 dark:text-rose-100'
                            : placed
                              ? 'bg-teal-50/75 border-teal-400 text-slate-900 dark:bg-teal-950/40 dark:border-teal-700 dark:text-slate-100'
                              : 'border-dashed border-stone-300 dark:border-slate-700 bg-[#FAF7F2]/40 dark:bg-slate-950/30 text-slate-400'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={!placed || orderChecked}
                        onClick={() => {
                          if (!placed || orderChecked) return;
                          setPlacedSteps((prev) => prev.filter((_, i) => i !== slotIdx));
                        }}
                        className="flex-1 text-left flex items-start gap-2.5 text-sm"
                      >
                        <span className="font-mono-tabular font-bold text-xs mt-0.5 shrink-0 w-5">
                          {slotIdx + 1}.
                        </span>
                        <span className="font-medium">
                          {placed ?? 'Выберите шаг ниже...'}
                        </span>
                      </button>

                      {placed && !orderChecked && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={slotIdx === 0}
                            onClick={() => movePlacedStep(slotIdx, -1)}
                            aria-label="Переместить шаг выше"
                            className="min-h-[34px] min-w-[34px] rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-35"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={slotIdx === placedSteps.length - 1}
                            onClick={() => movePlacedStep(slotIdx, 1)}
                            aria-label="Переместить шаг ниже"
                            className="min-h-[34px] min-w-[34px] rounded-lg border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs disabled:opacity-35"
                          >
                            ↓
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Remaining steps pool */}
              {!orderChecked && (
                <div className="space-y-2 pt-2 border-t border-stone-200 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Доступные этапы:
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {shuffledOrderPool
                      .filter((step) => !placedSteps.includes(step))
                      .map((step) => (
                        <button
                          key={step}
                          type="button"
                          onClick={() => setPlacedSteps((prev) => [...prev, step])}
                          className="min-h-[46px] text-left rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/60 hover:bg-stone-100 dark:hover:bg-slate-800 px-4 py-2.5 text-sm text-slate-800 dark:text-slate-100 transition-colors"
                        >
                          + {step}
                        </button>
                      ))}
                  </div>

                  {placedSteps.length === currentQuestion.orderSteps.length && (
                    <button
                      type="button"
                      onClick={handleCheckOrder}
                      className="mt-2 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                    >
                      Проверить порядок
                    </button>
                  )}
                </div>
              )}

              {orderChecked && (
                <div className="rounded-2xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950/70 p-4 space-y-2">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {currentQuestion.orderSteps.every((s, idx) => placedSteps[idx] === s)
                      ? 'Алгоритм собран верно!'
                      : 'Есть неточности — посмотрите правильный порядок:'}
                  </div>
                  <ol className="list-decimal list-inside text-xs sm:text-sm text-teal-900 dark:text-teal-300 space-y-1">
                    {currentQuestion.orderSteps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() => finishOrNext(answers)}
                    className="mt-2 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                  >
                    {currentIndex + 1 < sessionQuestions.length
                      ? 'Следующий вопрос →'
                      : 'Показать итоги'}
                  </button>
                </div>
              )}
            </div>
          ) : currentQuestion.mode === 'image' && currentDiagram ? (
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-6 items-start">
              <div>
                <div className="rounded-2xl bg-[#FAF7F2] border border-stone-200 dark:border-slate-700 p-3 flex flex-col items-center">
                  <img
                    src={resolvePublicAsset(currentDiagram.imagePath)}
                    alt={currentDiagram.title}
                    className="max-h-[420px] w-auto object-contain mx-auto"
                  />
                  <div className="mt-2 text-xs text-slate-600 font-mono-tabular text-center">
                    {currentDiagram.figureNumber}. {currentDiagram.title}
                  </div>
                </div>
              </div>

              <div>
                <div className="inline-block text-xs font-semibold uppercase tracking-wider text-teal-800 dark:text-teal-300 mb-2">
                  Определите цифру {currentQuestion.targetNumber}
                </div>
                <h2 className="font-serif-editorial text-xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                  {currentQuestion.prompt}
                </h2>

                <div className="mt-4 space-y-2.5">
                  {currentQuestion.options?.map((opt, idx) => {
                    const answered = selectedOption !== null;
                    const isThisSelected = selectedOption === idx;
                    const isRight = idx === currentQuestion.correctIndex;
                    let cls =
                      'bg-[#FAF7F2] border-stone-200 text-slate-900 hover:bg-stone-100 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-100 dark:hover:bg-slate-800';
                    if (answered) {
                      if (isRight) {
                        cls =
                          'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-500 dark:text-emerald-100';
                      } else if (isThisSelected) {
                        cls =
                          'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-950/60 dark:border-rose-500 dark:text-rose-100';
                      } else {
                        cls =
                          'bg-white border-stone-200 text-slate-400 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-500';
                      }
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered}
                        onClick={() => handleSelectOption(idx)}
                        className={`w-full min-h-[48px] text-left rounded-2xl px-4 py-3 border text-sm sm:text-[15px] font-medium flex items-center justify-between gap-3 transition-colors ${cls}`}
                      >
                        <span>{opt}</span>
                        {answered && isRight && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        {answered && isThisSelected && !isRight && (
                          <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null && (
                  <div className="mt-5 rounded-2xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950/70 p-4">
                    <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {selectedOption === currentQuestion.correctIndex ? 'Верно' : 'Нужно повторить'}
                    </div>
                    <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {currentQuestion.explanation}
                    </p>
                    <button
                      type="button"
                      onClick={() => finishOrNext(answers)}
                      className="mt-4 w-full min-h-[48px] rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                    >
                      {currentIndex + 1 < sessionQuestions.length
                        ? 'Следующий вопрос →'
                        : 'Показать итоги'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : currentQuestion.mode === 'flashcard' ? (
            <TactileFlashcard
              key={currentQuestion.id}
              question={currentQuestion}
              flipped={cardFlipped}
              onFlip={() => setCardFlipped((f) => !f)}
              onSwipeDecision={handleFlashcardDecision}
            />
          ) : (
            <div className="mt-4">
              <h2 className="font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50 leading-snug">
                {currentQuestion.prompt}
              </h2>

              <div className="mt-5 grid grid-cols-1 gap-2.5">
                {currentQuestion.options?.map((opt, idx) => {
                  const answered = selectedOption !== null;
                  const isThisSelected = selectedOption === idx;
                  const isRight = idx === currentQuestion.correctIndex;
                  let cls =
                    'bg-[#FAF7F2] border-stone-200 text-slate-900 hover:bg-stone-100 dark:bg-slate-950/60 dark:border-slate-800 dark:text-slate-100 dark:hover:bg-slate-800';
                  if (answered) {
                    if (isRight) {
                      cls =
                        'bg-emerald-50 border-emerald-500 text-emerald-950 dark:bg-emerald-950/60 dark:border-emerald-500 dark:text-emerald-100';
                    } else if (isThisSelected) {
                      cls =
                        'bg-rose-50 border-rose-500 text-rose-950 dark:bg-rose-950/60 dark:border-rose-500 dark:text-rose-100';
                    } else {
                      cls =
                        'bg-white border-stone-200 text-slate-400 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-500';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={answered}
                      onClick={() => handleSelectOption(idx)}
                      className={`w-full min-h-[48px] text-left rounded-2xl px-4 py-3 border text-sm sm:text-base font-medium flex items-center justify-between gap-3 transition-colors ${cls}`}
                    >
                      <span>{opt}</span>
                      {answered && isRight && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      {answered && isThisSelected && !isRight && (
                        <XCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="mt-5 rounded-2xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950/70 p-4">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {selectedOption === currentQuestion.correctIndex ? 'Верно' : 'Не совсем так'}
                  </div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {currentQuestion.explanation}
                  </p>
                  <button
                    type="button"
                    onClick={() => finishOrNext(answers)}
                    className="mt-4 w-full sm:w-auto min-h-[48px] px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium transition-colors"
                  >
                    {currentIndex + 1 < sessionQuestions.length
                      ? 'Следующий вопрос →'
                      : 'Завершить и посмотреть итоги'}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (stage === 'summary') {
    const correctCount = answers.filter((a) => a.correct).length;
    const total = sessionQuestions.length;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const missedQuestions = sessionQuestions.filter(
      (q) => !answers.find((a) => a.questionId === q.id)?.correct
    );

    return (
      <div className="max-w-3xl mx-auto rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-6 sm:p-8 shadow-sm">
        <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
          Результат самопроверки
        </div>
        <h2 className="mt-1 font-serif-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50">
          Верно: {correctCount} из {total} ({accuracy}%)
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          {accuracy >= 85
            ? 'Отличное уверенное знание материала по учебнику Федюковича.'
            : accuracy >= 60
              ? 'Хорошая база. Вопросы с ошибками добавлены в очередь умного повторения.'
              : 'Полезная тренировка — загляните в конспект или шпаргалки по этим темам.'}
        </p>

        {missedQuestions.length > 0 && (
          <div className="mt-6 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Что стоит закрепить ({missedQuestions.length})
            </h3>
            {missedQuestions.map((mq) => (
              <div
                key={mq.id}
                className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/60 p-4"
              >
                <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {mq.prompt}
                </div>
                <div className="mt-1.5 text-sm font-semibold text-teal-800 dark:text-teal-300">
                  Ответ: {mq.answerText}
                </div>
                <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {mq.explanation}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {missedQuestions.length > 0 && (
            <button
              type="button"
              onClick={() => startSession(missedQuestions)}
              className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Повторить ошибки ({missedQuestions.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => startSession()}
            className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" />
            Пройти новый набор
          </button>
          <button
            type="button"
            onClick={() => setStage('builder')}
            className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors"
          >
            Вернуться к конструктору
          </button>
        </div>
      </div>
    );
  }

  // BUILDER STAGE
  const topicStats = progress.topicStats ?? {};

  return (
    <div className="space-y-6">
      {/* Smart Repetition & Quick Launch Bar */}
      <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Умное повторение и быстрые тренировки
            </div>
            <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
              {weakTopicIds.length > 0 ? (
                <>
                  Слабые темы сейчас:{' '}
                  {weakTopicIds.slice(0, 3).map((tid, i) => {
                    const t = topicMap.get(tid);
                    const st = topicStats[tid];
                    const acc = st ? Math.round((st.correct / st.answered) * 100) : 0;
                    return (
                      <span key={tid}>
                        {i > 0 ? ' · ' : ''}
                        <strong className="font-medium text-slate-900 dark:text-slate-200">
                          {t?.shortTitle} ({acc}%)
                        </strong>
                      </span>
                    );
                  })}
                </>
              ) : (
                'Ошибочные вопросы автоматически возвращаются через 0, 1, 3 и 7 дней по интервальной системе.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              disabled={dueQuestionIds.length === 0}
              onClick={() => {
                const dueSet = new Set(dueQuestionIds);
                const list = shuffleWithRng(questions.filter((q) => dueSet.has(q.id))).slice(0, 20);
                startSession(list);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-45 disabled:hover:bg-amber-600 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Повторить сегодня ({dueQuestionIds.length})
            </button>

            <button
              type="button"
              onClick={() =>
                startSession(buildQuickFiveMinuteSession(questions, topics, progress, courseFilter))
              }
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Clock className="w-4 h-4" />
              Быстрая 5-минутка (8 вопр.)
            </button>

            {bookmarkedQuestions.length > 0 && (
              <button
                type="button"
                onClick={() => startSession(shuffleWithRng(bookmarkedQuestions))}
                className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Bookmark className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Избранные ({bookmarkedQuestions.length})
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-6 items-start">
        {/* Left: Topic & Mode selectors */}
        <div className="space-y-6">
          {/* 1. Modes */}
          <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
                <Layers className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                1. Форматы заданий
              </div>
              <button
                type="button"
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    modes: ['choice', 'flashcard', 'image', 'hotspot', 'match', 'order'],
                  })
                }
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
              >
                Включить все 6
              </button>
            </div>
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {(Object.keys(MODE_LABELS) as QuestionMode[]).map((mode) => {
                const active = config.modes.includes(mode);
                const Icon =
                  mode === 'choice'
                    ? ClipboardCheck
                    : mode === 'flashcard'
                      ? HelpCircle
                      : mode === 'image'
                        ? ImageIcon
                        : mode === 'hotspot'
                          ? Crosshair
                          : mode === 'match'
                            ? Link2
                            : mode === 'order'
                              ? ListOrdered
                              : ArrowUpDown;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      const next = toggleItem(config.modes, mode);
                      if (next.length > 0) {
                        onChangeConfig({...config, modes: next});
                      }
                    }}
                    className={`min-h-[82px] text-left rounded-2xl p-3.5 border transition-colors flex flex-col justify-between ${
                      active
                        ? 'bg-teal-50/90 border-teal-600 text-teal-950 dark:bg-teal-950/60 dark:border-teal-500 dark:text-teal-100'
                        : 'bg-[#FAF7F2]/60 border-stone-200 text-slate-700 hover:bg-stone-100 dark:bg-slate-950/50 dark:border-slate-800 dark:text-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="text-xs font-medium">{active ? 'Вкл' : 'Выкл'}</span>
                    </div>
                    <div className="mt-2">
                      <div className="text-sm font-semibold leading-snug">
                        {MODE_LABELS[mode].title}
                      </div>
                      <div className="text-xs opacity-80 mt-0.5 leading-snug">
                        {MODE_LABELS[mode].desc}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Topic checklist */}
          <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                2. Темы для тренировки
              </h2>
              <div className="flex flex-wrap gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({...config, topicIds: visibleTopics.map((t) => t.id)})
                  }
                  className="min-h-[36px] px-2.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  Выбрать все
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChangeConfig({
                      ...config,
                      topicIds: visibleTopics
                        .filter(
                          (t) =>
                            !progress.completedTopicIds.includes(t.id) &&
                            !progress.excludedTopicIds.includes(t.id)
                        )
                        .map((t) => t.id),
                    })
                  }
                  className="min-h-[36px] px-2.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  Только непройденные
                </button>
                <button
                  type="button"
                  onClick={() => onChangeConfig({...config, topicIds: []})}
                  className="min-h-[36px] px-2.5 rounded-lg border border-stone-200 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium"
                >
                  Снять все
                </button>
              </div>
            </div>

            {/* Course filter bar */}
            <div
              role="group"
              aria-label="Фильтр по учебнику"
              className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-950/70 p-1 border border-stone-200 dark:border-slate-800"
            >
              {(
                [
                  {id: 'pathology', label: `Патология (${pathologyTopics.length})`},
                  {id: 'anatomy', label: `Анатомия (${anatomyTopics.length})`},
                  {id: 'all', label: `Оба курса (${topics.length})`},
                ] as {id: CourseFilter; label: string}[]
              ).map((opt) => {
                const active = courseFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectCourseFilter(opt.id)}
                    className={`min-h-[38px] px-2.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                      active
                        ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-sm'
                        : 'text-slate-700 hover:bg-stone-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {(courseFilter === 'all'
              ? [
                  {
                    heading: 'Внутренние болезни и патология (2011)',
                    list: pathologyTopics,
                  },
                  {
                    heading: 'Анатомия и физиология человека (2003)',
                    list: anatomyTopics,
                  },
                ]
              : [{heading: null, list: visibleTopics}]
            ).map((group, gIdx) => (
              <div key={group.heading ?? `group-${gIdx}`} className={gIdx > 0 ? 'mt-5' : 'mt-3'}>
                {group.heading && (
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    {group.heading}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {group.list.map((topic) => {
                    const checked = config.topicIds.includes(topic.id);
                    const isCompleted = progress.completedTopicIds.includes(topic.id);
                    const isExcluded = progress.excludedTopicIds.includes(topic.id);
                    const skippedByFilter =
                      isExcluded || (config.excludeCompletedTopics && isCompleted);
                    const qCount = countByTopic.get(topic.id) ?? 0;
                    const stat = topicStats[topic.id];
                    const acc =
                      stat && stat.answered > 0
                        ? Math.round((stat.correct / stat.answered) * 100)
                        : null;

                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() =>
                          onChangeConfig({
                            ...config,
                            topicIds: toggleItem(config.topicIds, topic.id),
                          })
                        }
                        className={`min-h-[52px] text-left rounded-xl px-3.5 py-2.5 border flex items-start justify-between gap-2 transition-colors ${
                          checked && !skippedByFilter
                            ? 'bg-teal-50/75 border-teal-500 text-slate-900 dark:bg-teal-950/50 dark:border-teal-600 dark:text-slate-100'
                            : 'bg-[#FAF7F2]/60 border-stone-200 text-slate-600 hover:bg-stone-100 dark:bg-slate-950/40 dark:border-slate-800 dark:text-slate-400'
                        }`}
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-medium leading-snug">
                            {topic.order}. {topic.shortTitle}
                          </span>
                          <span className="block text-xs mt-0.5 opacity-80 tabular-nums">
                            {qCount} вопр.
                            {acc !== null ? ` · ${acc}% верно` : ''}
                            {isCompleted ? ' · пройдена' : ''}
                            {isExcluded ? ' · исключена' : ''}
                          </span>
                        </span>
                        <span
                          className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 text-xs ${
                            checked
                              ? 'bg-teal-700 border-teal-700 text-white'
                              : 'border-stone-300 dark:border-slate-600'
                          }`}
                        >
                          {checked ? '✓' : ''}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </section>
        </div>

        {/* Right: Count, Exclusion Filters, Start & History */}
        <div className="space-y-6">
          <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/95 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              <SlidersHorizontal className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              3. Параметры запуска
            </div>

            <div className="mt-4">
              <div className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Количество вопросов
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {[5, 10, 15, 25, 50, questions.length].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => onChangeConfig({...config, questionCount: num})}
                    className={`min-h-[42px] px-3.5 rounded-xl text-sm font-mono-tabular font-medium border transition-colors ${
                      config.questionCount === num
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                        : 'bg-[#FAF7F2] text-slate-700 border-stone-200 hover:bg-stone-100 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800'
                    }`}
                  >
                    {num === questions.length ? 'Все' : num}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 space-y-2.5">
              <label className="flex items-start gap-3 cursor-pointer min-h-[40px] py-1">
                <input
                  type="checkbox"
                  checked={config.excludeCompletedTopics}
                  onChange={(e) =>
                    onChangeConfig({...config, excludeCompletedTopics: e.target.checked})
                  }
                  className="mt-1 w-4 h-4 accent-teal-700"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Исключать темы, отмеченные как «Пройдено»
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer min-h-[40px] py-1">
                <input
                  type="checkbox"
                  checked={config.excludeMasteredQuestions}
                  onChange={(e) =>
                    onChangeConfig({...config, excludeMasteredQuestions: e.target.checked})
                  }
                  className="mt-1 w-4 h-4 accent-teal-700"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Исключать вопросы, отмеченные «Знаю / Усвоено» ({progress.masteredQuestionIds.length})
                </span>
              </label>

              <label className="flex items-start gap-3 cursor-pointer min-h-[40px] py-1">
                <input
                  type="checkbox"
                  checked={config.prioritizeReviewQueue}
                  onChange={(e) =>
                    onChangeConfig({...config, prioritizeReviewQueue: e.target.checked})
                  }
                  className="mt-1 w-4 h-4 accent-teal-700"
                />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  Ставить первыми карточки к повторению ({dueQuestionIds.length})
                </span>
              </label>
            </div>

            <div className="mt-5 pt-4 border-t border-stone-200 dark:border-slate-800">
              <div className="text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                Доступно по фильтрам:{' '}
                <strong className="text-slate-900 dark:text-slate-100">
                  {eligibleQuestions.length}
                </strong>{' '}
                вопр.
              </div>

              {eligibleQuestions.length > 0 ? (
                <button
                  type="button"
                  onClick={() => startSession()}
                  className="mt-3 w-full min-h-[48px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors shadow-sm"
                >
                  <Play className="w-4 h-4" />
                  Начать тест ({Math.min(config.questionCount, eligibleQuestions.length)} вопр.)
                </button>
              ) : (
                <div className="mt-3 rounded-2xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/30 p-3.5 text-xs text-amber-950 dark:text-amber-200 space-y-2">
                  <div>
                    По текущим фильтрам не осталось вопросов (возможно, выбранные темы отмечены как
                    пройденные или все вопросы усвоены).
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeConfig({
                        ...config,
                        topicIds: visibleTopics.map((t) => t.id),
                        excludeCompletedTopics: false,
                        excludeMasteredQuestions: false,
                      })
                    }
                    className="font-semibold underline"
                  >
                    Включить все темы и вопросы
                  </button>
                </div>
              )}

              {progress.masteredQuestionIds.length > 0 && (
                <button
                  type="button"
                  onClick={onResetMastered}
                  className="mt-3 w-full min-h-[40px] rounded-xl text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Сбросить отметки усвоенных вопросов ({progress.masteredQuestionIds.length})
                </button>
              )}
            </div>
          </section>

          {/* Recent history */}
          {progress.quizHistory.length > 0 && (
            <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Последние попытки
              </h3>
              <ul className="mt-3 space-y-2">
                {progress.quizHistory.slice(0, 5).map((item) => {
                  const pct = item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0;
                  const dt = new Date(item.dateIso).toLocaleDateString('ru-RU', {
                    day: '2-digit',
                    month: 'short',
                  });
                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 py-1.5 border-b border-stone-100 dark:border-slate-800 last:border-b-0"
                    >
                      <span>{dt}</span>
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                        {item.correct}/{item.total} ({pct}%)
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
