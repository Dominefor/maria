import {Bookmark, Eye, EyeOff, Link2, Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {CheatSheetGroup, TopicId, TopicSection} from '../types/study';

interface CheatSheetsViewProps {
  cheatSheets: CheatSheetGroup[];
  topics: TopicSection[];
  initialTopicFilter: TopicId | 'all';
  bookmarkedIds: string[];
  drillMap: Record<string, string>;
  onChangeTopicFilter: (id: TopicId | 'all') => void;
  onToggleBookmark: (id: string) => void;
  onLaunchDrill: (questionId: string) => void;
}

export function CheatSheetsView({
  cheatSheets,
  topics,
  initialTopicFilter,
  bookmarkedIds,
  drillMap,
  onChangeTopicFilter,
  onToggleBookmark,
  onLaunchDrill,
}: CheatSheetsViewProps) {
  const [search, setSearch] = useState('');
  const [selfTestMask, setSelfTestMask] = useState(false);
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [revealedCells, setRevealedCells] = useState<Record<string, boolean>>({});

  const topicLookup = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);
  const bookmarkedSet = useMemo(() => new Set(bookmarkedIds), [bookmarkedIds]);

  const availableTopics = useMemo(() => {
    const ids = new Set(cheatSheets.map((c) => c.topicId));
    return topics.filter((t) => ids.has(t.id));
  }, [cheatSheets, topics]);

  const courseBookmarkedCount = useMemo(
    () => cheatSheets.filter((c) => bookmarkedSet.has(c.id)).length,
    [cheatSheets, bookmarkedSet]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return cheatSheets.filter((group) => {
      if (onlyBookmarked && !bookmarkedSet.has(group.id)) {
        return false;
      }
      if (initialTopicFilter !== 'all' && group.topicId !== initialTopicFilter) {
        return false;
      }
      if (!q) return true;
      const inMeta =
        group.title.toLowerCase().includes(q) || group.subtitle.toLowerCase().includes(q);
      const inRows = group.rows?.some((r) => r.some((c) => c.toLowerCase().includes(q))) ?? false;
      const inItems =
        group.items?.some(
          (i) =>
            i.term.toLowerCase().includes(q) ||
            i.value.toLowerCase().includes(q) ||
            (i.note?.toLowerCase().includes(q) ?? false) ||
            (i.latin?.toLowerCase().includes(q) ?? false)
        ) ?? false;
      return inMeta || inRows || inItems;
    });
  }, [cheatSheets, initialTopicFilter, onlyBookmarked, bookmarkedSet, search]);

  const toggleReveal = (key: string) => {
    setRevealedCells((prev) => ({...prev, [key]: !prev[key]}));
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 flex flex-col md:flex-row md:items-center gap-3 justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Найти кость, симптом, диету, норму, ЭКГ..."
            className="w-full min-h-[44px] pl-10 pr-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            setSelfTestMask((v) => !v);
            setRevealedCells({});
          }}
          className={`min-h-[44px] px-4 rounded-xl text-sm font-medium inline-flex items-center gap-2 border transition-colors ${
            selfTestMask
              ? 'bg-teal-700 border-teal-700 text-white'
              : 'bg-[#FAF7F2] border-stone-300 text-slate-800 hover:bg-stone-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-100'
          }`}
        >
          {selfTestMask ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          {selfTestMask ? 'Самопроверка: ответы скрыты' : 'Скрыть ответы для самопроверки'}
        </button>
      </div>

      {/* Topic filter strip */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setOnlyBookmarked(false);
            onChangeTopicFilter('all');
          }}
          className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition-colors border ${
            initialTopicFilter === 'all' && !onlyBookmarked
              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
              : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-100 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
          }`}
        >
          Все справочники ({cheatSheets.length})
        </button>
        <button
          type="button"
          onClick={() => setOnlyBookmarked((v) => !v)}
          className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium inline-flex items-center gap-1.5 transition-colors border ${
            onlyBookmarked
              ? 'bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200'
              : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-100 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
          }`}
        >
          <Bookmark className="w-3.5 h-3.5" />
          Избранные ({courseBookmarkedCount})
        </button>
        {availableTopics.map((topic) => (
          <button
            key={topic.id}
            type="button"
            onClick={() => {
              setOnlyBookmarked(false);
              onChangeTopicFilter(topic.id);
            }}
            className={`min-h-[40px] px-3.5 rounded-xl text-sm font-medium transition-colors border ${
              initialTopicFilter === topic.id && !onlyBookmarked
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-700 border-stone-200 hover:bg-stone-100 dark:bg-slate-900 dark:text-slate-300 dark:border-slate-800'
            }`}
          >
            {topic.shortTitle}
          </button>
        ))}
      </div>

      {/* Cheat sheet cards & tables */}
      <div className="space-y-6">
        {filtered.map((group) => {
          const topic = topicLookup.get(group.topicId);
          const isStarred = bookmarkedSet.has(group.id);
          const linkedDrillId = drillMap[group.id];
          return (
            <section
              key={group.id}
              className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-stone-200 dark:border-slate-800">
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                    {topic?.shortTitle} · {group.pagesRef}
                  </div>
                  <h2 className="mt-0.5 font-serif-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                    {group.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
                    {group.subtitle}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {linkedDrillId && (
                    <button
                      type="button"
                      onClick={() => onLaunchDrill(linkedDrillId)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Тренировать в парах →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleBookmark(group.id)}
                    aria-label={
                      isStarred
                        ? `Убрать шпаргалку «${group.title}» из избранного`
                        : `Сохранить шпаргалку «${group.title}» в избранное`
                    }
                    title={isStarred ? 'В избранном' : 'В избранное'}
                    className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border transition-colors ${
                      isStarred
                        ? 'bg-amber-50 border-amber-300 text-amber-600 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-400'
                        : 'border-stone-200 text-slate-400 hover:text-slate-700 hover:bg-stone-100 dark:border-slate-700 dark:hover:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Bookmark className={`w-4 h-4 ${isStarred ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </div>

              {group.kind === 'table' && group.columns && group.rows && (
                <div className="mt-4 overflow-x-auto -mx-2 px-2">
                  <table className="w-full text-left border-collapse min-w-[540px]">
                    <thead>
                      <tr className="border-b border-stone-200 dark:border-slate-700 text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {group.columns.map((col, idx) => (
                          <th key={idx} className="py-2.5 pr-4 font-semibold">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100 dark:divide-slate-800/80 text-sm">
                      {group.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="align-top">
                          {row.map((cell, cIdx) => {
                            const key = `${group.id}-${rIdx}-${cIdx}`;
                            const canMask = selfTestMask && cIdx > 0;
                            const isRevealed = Boolean(revealedCells[key]);
                            return (
                              <td
                                key={cIdx}
                                className={`py-3 pr-4 leading-relaxed ${
                                  cIdx === 0
                                    ? 'font-medium text-slate-900 dark:text-slate-100'
                                    : 'text-slate-700 dark:text-slate-300 tabular-nums'
                                }`}
                              >
                                {canMask ? (
                                  <button
                                    type="button"
                                    onClick={() => toggleReveal(key)}
                                    className={`text-left rounded-lg px-2 py-1 -mx-2 transition-all ${
                                      isRevealed
                                        ? 'bg-teal-50/70 dark:bg-teal-950/30 text-slate-900 dark:text-slate-100'
                                        : 'bg-stone-200/80 dark:bg-slate-800 text-transparent select-none hover:bg-stone-300/80 dark:hover:bg-slate-700'
                                    }`}
                                    title={isRevealed ? 'Скрыть' : 'Нажмите, чтобы проверить'}
                                  >
                                    {cell}
                                  </button>
                                ) : (
                                  cell
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {group.kind === 'cards' && group.items && (
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {group.items.map((item, idx) => {
                    const key = `${group.id}-item-${idx}`;
                    const isRevealed = !selfTestMask || Boolean(revealedCells[key]);
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/80 dark:bg-slate-950/60 p-4 flex flex-col justify-between"
                      >
                        <div>
                          <div className="text-base font-semibold text-slate-900 dark:text-slate-100">
                            {item.term}
                          </div>
                          {item.latin && (
                            <div className="text-xs italic text-slate-500 dark:text-slate-400 mt-0.5">
                              {item.latin}
                            </div>
                          )}
                        </div>

                        <div className="mt-3">
                          {selfTestMask && !isRevealed ? (
                            <button
                              type="button"
                              onClick={() => toggleReveal(key)}
                              className="w-full min-h-[44px] rounded-xl border border-dashed border-stone-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-900"
                            >
                              Нажмите, чтобы открыть подсказку
                            </button>
                          ) : (
                            <div
                              onClick={() => selfTestMask && toggleReveal(key)}
                              className={selfTestMask ? 'cursor-pointer' : ''}
                            >
                              <div className="text-sm font-semibold text-teal-800 dark:text-teal-300 tabular-nums">
                                {item.value}
                              </div>
                              {item.note && (
                                <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                                  {item.note}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}

        {filtered.length === 0 && (
          <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-slate-600 dark:text-slate-400">
            По вашему запросу шпаргалок не найдено. Попробуйте очистить фильтр.
          </div>
        )}
      </div>
    </div>
  );
}
