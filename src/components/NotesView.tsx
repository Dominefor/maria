import {
  BookOpen,
  CheckCircle2,
  Circle,
  EyeOff,
  GraduationCap,
  Image as ImageIcon,
  Lightbulb,
  Play,
  Search,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {StudyProgress, TopicId, TopicSection} from '../types/study';

interface NotesViewProps {
  topics: TopicSection[];
  progress: StudyProgress;
  onToggleTopicCompleted: (topicId: TopicId) => void;
  onToggleTopicExcluded: (topicId: TopicId) => void;
  onJumpToCheatSheets: (topicId: TopicId) => void;
  onJumpToAtlas: (topicId: TopicId) => void;
  onStartTopicQuiz: (topicId: TopicId) => void;
}

export function NotesView({
  topics,
  progress,
  onToggleTopicCompleted,
  onToggleTopicExcluded,
  onJumpToCheatSheets,
  onJumpToAtlas,
  onStartTopicQuiz,
}: NotesViewProps) {
  const [selectedId, setSelectedId] = useState<TopicId>(topics[0].id);
  const [search, setSearch] = useState('');
  const [mobileListOpen, setMobileListOpen] = useState(false);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return topics;
    return topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.summaryLead.toLowerCase().includes(q) ||
        t.keyPoints.some(
          (kp) =>
            kp.heading.toLowerCase().includes(q) ||
            kp.bullets.some((b) => b.toLowerCase().includes(q))
        )
    );
  }, [topics, search]);

  const activeTopic = useMemo(() => {
    return (
      filteredTopics.find((t) => t.id === selectedId) ??
      filteredTopics[0] ??
      topics.find((t) => t.id === selectedId) ??
      topics[0]
    );
  }, [filteredTopics, selectedId, topics]);

  const courseCompletedCount = useMemo(
    () => topics.filter((t) => progress.completedTopicIds.includes(t.id)).length,
    [topics, progress.completedTopicIds]
  );

  const isCompleted = progress.completedTopicIds.includes(activeTopic.id);
  const isExcluded = progress.excludedTopicIds.includes(activeTopic.id);
  const textbookShortName =
    activeTopic.course === 'pathology'
      ? 'Н. И. Федюкович «Внутренние болезни»'
      : 'Н. И. Федюкович «Анатомия и физиология»';

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[310px_1fr] gap-5 lg:gap-6 items-start">
      {/* Mobile compact active topic bar + expandable list */}
      <div className="lg:hidden rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3">
        <button
          type="button"
          onClick={() => setMobileListOpen((o) => !o)}
          className="w-full min-h-[44px] flex items-center justify-between gap-3 text-left px-1"
        >
          <span className="min-w-0">
            <span className="block text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Раздел {activeTopic.order} из {topics.length} · Пройдено {courseCompletedCount}
            </span>
            <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeTopic.shortTitle}
            </span>
          </span>
          <span className="shrink-0 text-xs font-medium text-teal-700 dark:text-teal-400 px-2.5 py-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50">
            {mobileListOpen ? 'Скрыть темы' : 'Выбрать тему'}
          </span>
        </button>

        {mobileListOpen && (
          <div className="mt-3 pt-3 border-t border-stone-200 dark:border-slate-800 space-y-1.5">
            {topics.map((topic) => {
              const active = topic.id === activeTopic.id;
              const done = progress.completedTopicIds.includes(topic.id);
              return (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(topic.id);
                    setMobileListOpen(false);
                  }}
                  className={`w-full min-h-[44px] text-left rounded-xl px-3 py-2 flex items-center gap-2.5 transition-colors ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'hover:bg-stone-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {done ? (
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${active ? 'text-teal-100' : 'text-emerald-600 dark:text-emerald-400'}`}
                    />
                  ) : (
                    <Circle
                      className={`w-4 h-4 shrink-0 ${active ? 'text-teal-200/70' : 'text-slate-300 dark:text-slate-600'}`}
                    />
                  )}
                  <span className="text-sm font-medium flex-1 truncate">
                    {topic.order}. {topic.shortTitle}
                  </span>
                  <span
                    className={`text-xs shrink-0 ${active ? 'text-teal-100/90' : 'text-slate-500 dark:text-slate-400'}`}
                  >
                    {topic.pagesRange}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop left rail: topic directory */}
      <aside className="hidden lg:block rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 sticky top-20">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по темам и терминам..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          />
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
          <span>Разделы учебника</span>
          <span className="tabular-nums">
            Пройдено {courseCompletedCount} из {topics.length}
          </span>
        </div>

        <nav aria-label="Темы конспектов" className="mt-2 space-y-1 max-h-[62vh] overflow-y-auto pr-0.5">
          {filteredTopics.map((topic) => {
            const active = topic.id === activeTopic.id;
            const done = progress.completedTopicIds.includes(topic.id);
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => setSelectedId(topic.id)}
                className={`w-full min-h-[48px] text-left rounded-xl px-3 py-2.5 flex items-start gap-2.5 transition-colors ${
                  active
                    ? 'bg-teal-700 text-white dark:bg-teal-600'
                    : 'hover:bg-stone-100 dark:hover:bg-slate-800/80 text-slate-800 dark:text-slate-200'
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2
                      className={`w-4 h-4 ${active ? 'text-teal-100' : 'text-emerald-600 dark:text-emerald-400'}`}
                    />
                  ) : (
                    <Circle
                      className={`w-4 h-4 ${active ? 'text-teal-200/70' : 'text-slate-300 dark:text-slate-600'}`}
                    />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-snug">
                    {topic.order}. {topic.shortTitle}
                  </span>
                  <span
                    className={`block text-xs mt-0.5 ${
                      active ? 'text-teal-100/90' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {topic.pagesRange}
                  </span>
                </span>
              </button>
            );
          })}
          {filteredTopics.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400 px-2 py-4 text-center">
              Ничего не найдено по запросу «{search}».
            </p>
          )}
        </nav>
      </aside>

      {/* Main reader */}
      <article className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-8 shadow-sm">
        <header className="border-b border-stone-200 dark:border-slate-800 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono-tabular">
              Раздел {activeTopic.order} · {activeTopic.pagesRange} · {textbookShortName}
            </span>
            {isCompleted && (
              <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                Отмечено как пройденное
              </span>
            )}
          </div>

          <h1 className="mt-2 font-serif-editorial text-2xl sm:text-3xl font-semibold text-slate-900 dark:text-slate-50 leading-tight">
            {activeTopic.title}
          </h1>

          <p className="mt-3 text-base leading-relaxed text-slate-700 dark:text-slate-300">
            {activeTopic.summaryLead}
          </p>

          {/* Completion & test exclusion controls */}
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onToggleTopicCompleted(activeTopic.id)}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors border ${
                isCompleted
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 dark:bg-emerald-950/50 dark:border-emerald-800 dark:text-emerald-200'
                  : 'bg-[#FAF7F2] border-stone-300 text-slate-800 hover:bg-stone-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {isCompleted ? 'Тема пройдена' : 'Отметить тему пройденной'}
            </button>

            <button
              type="button"
              onClick={() => onToggleTopicExcluded(activeTopic.id)}
              className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 transition-colors border ${
                isExcluded
                  ? 'bg-amber-50 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200'
                  : 'bg-white border-stone-200 text-slate-700 hover:bg-stone-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              <EyeOff className="w-4 h-4" />
              {isExcluded ? 'Исключена из тестов' : 'Исключить из тестов'}
            </button>
          </div>
        </header>

        {/* Key anchor points */}
        <div className="mt-6 space-y-6">
          {activeTopic.keyPoints.map((block) => (
            <section
              key={block.heading}
              className="rounded-2xl border border-stone-200/90 dark:border-slate-800 bg-[#FAF7F2]/75 dark:bg-slate-950/50 p-4 sm:p-5"
            >
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                {block.heading}
              </h2>
              <ul className="mt-3 space-y-2.5">
                {block.bullets.map((bullet, idx) => (
                  <li
                    key={idx}
                    className="flex gap-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-700 dark:text-slate-300"
                  >
                    <span className="mt-2 w-1.5 h-1.5 rounded-full bg-teal-700 dark:bg-teal-400 shrink-0" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
              {block.memoryHook && (
                <div className="mt-3.5 rounded-xl bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-3.5 py-2.5 text-sm text-amber-950 dark:text-amber-200 flex gap-2.5 items-start">
                  <Lightbulb className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 shrink-0" />
                  <span>
                    <strong className="font-semibold">Как запомнить: </strong>
                    {block.memoryHook}
                  </span>
                </div>
              )}
            </section>
          ))}
        </div>

        {/* Cross-course bridge */}
        <section className="mt-6 rounded-2xl border border-teal-200 dark:border-teal-900/70 bg-teal-50/60 dark:bg-teal-950/30 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-teal-900 dark:text-teal-200">
            <GraduationCap className="w-4 h-4 shrink-0" />
            {activeTopic.course === 'pathology'
              ? 'Связь с анатомией и физиологией (база)'
              : 'Мостик к следующему предмету — Патологии человека'}
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-teal-950/90 dark:text-teal-100/90">
            {activeTopic.pathologyBridge}
          </p>
        </section>

        {/* Quick actions for this topic */}
        <footer className="mt-6 pt-5 border-t border-stone-200 dark:border-slate-800 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onStartTopicQuiz(activeTopic.id)}
            className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" />
            Проверить себя по теме
          </button>
          <button
            type="button"
            onClick={() => onJumpToAtlas(activeTopic.id)}
            className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            <ImageIcon className="w-4 h-4" />
            Схемы учебника
          </button>
          <button
            type="button"
            onClick={() => onJumpToCheatSheets(activeTopic.id)}
            className="min-h-[44px] px-4 rounded-xl border border-stone-300 dark:border-slate-700 hover:bg-stone-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium inline-flex items-center gap-2 transition-colors"
          >
            Открыть шпаргалки
          </button>
        </footer>
      </article>
    </div>
  );
}
