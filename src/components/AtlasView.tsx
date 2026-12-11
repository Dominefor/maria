import {ChevronLeft, ChevronRight, Eye, EyeOff, Maximize2, Play, Search, X} from 'lucide-react';
import {useMemo, useState} from 'react';
import type {TextbookDiagram, TopicId, TopicSection} from '../types/study';
import {resolvePublicAsset} from '../utils/quizEngine';

interface AtlasViewProps {
  diagrams: TextbookDiagram[];
  topics: TopicSection[];
  selectedTopicFilter: TopicId | 'all';
  onChangeTopicFilter: (id: TopicId | 'all') => void;
  onStartImageQuiz: (topicId: TopicId | 'all') => void;
}

export function AtlasView({
  diagrams,
  topics,
  selectedTopicFilter,
  onChangeTopicFilter,
  onStartImageQuiz,
}: AtlasViewProps) {
  const filteredDiagrams = useMemo(() => {
    if (selectedTopicFilter === 'all') return diagrams;
    return diagrams.filter((d) => d.topicId === selectedTopicFilter);
  }, [diagrams, selectedTopicFilter]);

  const [selectedDiagramId, setSelectedDiagramId] = useState<string>(diagrams[0]?.id ?? '');
  const [hideLabels, setHideLabels] = useState(false);
  const [revealedLabels, setRevealedLabels] = useState<Record<string, boolean>>({});
  const [labelSearch, setLabelSearch] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);

  const activeDiagram = useMemo(() => {
    return (
      filteredDiagrams.find((d) => d.id === selectedDiagramId) ??
      filteredDiagrams[0] ??
      diagrams[0]
    );
  }, [filteredDiagrams, selectedDiagramId, diagrams]);

  const activeIdx = activeDiagram
    ? filteredDiagrams.findIndex((d) => d.id === activeDiagram.id)
    : -1;

  const topicLookup = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  const availableTopics = useMemo(() => {
    const ids = new Set(diagrams.map((d) => d.topicId));
    return topics.filter((t) => ids.has(t.id));
  }, [diagrams, topics]);

  const visibleLabels = useMemo(() => {
    const q = labelSearch.trim().toLowerCase();
    if (!q) return activeDiagram.labels;
    return activeDiagram.labels.filter(
      (l) => l.name.toLowerCase().includes(q) || l.num.toLowerCase().includes(q)
    );
  }, [activeDiagram, labelSearch]);

  const handleSelectDiagram = (id: string) => {
    setSelectedDiagramId(id);
    setRevealedLabels({});
    setLabelSearch('');
  };

  const stepDiagram = (delta: number) => {
    if (filteredDiagrams.length <= 1) return;
    const nextIdx = (activeIdx + delta + filteredDiagrams.length) % filteredDiagrams.length;
    handleSelectDiagram(filteredDiagrams[nextIdx].id);
  };

  if (!activeDiagram) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Diagram switcher & test CTA */}
      <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2.5">
          <select
            aria-label="Фильтр по разделу учебника"
            value={selectedTopicFilter}
            onChange={(e) => onChangeTopicFilter(e.target.value as TopicId | 'all')}
            className="min-h-[44px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
          >
            <option value="all">Все разделы ({diagrams.length} схем)</option>
            {availableTopics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.shortTitle}
              </option>
            ))}
          </select>

          <div className="flex flex-1 items-center gap-1.5 min-w-[240px]">
            <button
              type="button"
              onClick={() => stepDiagram(-1)}
              aria-label="Предыдущая схема"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <select
              aria-label="Выбрать рисунок учебника"
              value={activeDiagram.id}
              onChange={(e) => handleSelectDiagram(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
            >
              {filteredDiagrams.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.figureNumber} · {d.title} (стр. {d.pdfPage})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => stepDiagram(1)}
              aria-label="Следующая схема"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onStartImageQuiz(selectedTopicFilter)}
          className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shrink-0"
        >
          <Play className="w-4 h-4" />
          Тест по рисункам
        </button>
      </div>

      {/* Two-zone interactive diagram explorer */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
        {/* Left: Illustration Plate */}
        <div className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                {activeDiagram.figureNumber} · стр. {activeDiagram.pdfPage}
                {topicLookup.get(activeDiagram.topicId)
                  ? ` · ${topicLookup.get(activeDiagram.topicId)?.shortTitle}`
                  : ''}
              </div>
              <h2 className="font-serif-editorial text-xl font-semibold text-slate-900 dark:text-slate-50">
                {activeDiagram.title}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setZoomOpen(true)}
              aria-label="Увеличить рисунок"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 shrink-0"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>

          <div
            onClick={() => setZoomOpen(true)}
            className="cursor-zoom-in rounded-2xl bg-[#FAF7F2] border border-stone-200 dark:border-slate-700 p-3 flex items-center justify-center overflow-hidden"
          >
            <img
              src={resolvePublicAsset(activeDiagram.imagePath)}
              alt={`${activeDiagram.figureNumber}. ${activeDiagram.title}`}
              className="max-h-[540px] w-auto object-contain mx-auto select-none"
            />
          </div>

          {activeDiagram.note && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{activeDiagram.note}</p>
          )}
        </div>

        {/* Right: Interactive Legend & Self-Check */}
        <div className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 sm:p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-200 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Обозначения ({activeDiagram.labels.length})
            </h3>
            <button
              type="button"
              onClick={() => {
                setHideLabels((v) => !v);
                setRevealedLabels({});
              }}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 border transition-colors ${
                hideLabels
                  ? 'bg-teal-700 border-teal-700 text-white'
                  : 'bg-[#FAF7F2] border-stone-300 text-slate-800 hover:bg-stone-100 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              {hideLabels ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {hideLabels ? 'Показать все подписи' : 'Скрыть для проверки'}
            </button>
          </div>

          <div className="relative mt-3">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={labelSearch}
              onChange={(e) => setLabelSearch(e.target.value)}
              placeholder="Найти цифру или структуру..."
              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
            />
          </div>

          <ul className="mt-3 space-y-1.5 max-h-[470px] overflow-y-auto pr-1">
            {visibleLabels.map((lbl) => {
              const key = `${activeDiagram.id}-${lbl.num}`;
              const isRevealed = !hideLabels || Boolean(revealedLabels[key]);
              return (
                <li key={lbl.num}>
                  <button
                    type="button"
                    onClick={() =>
                      hideLabels &&
                      setRevealedLabels((prev) => ({...prev, [key]: !prev[key]}))
                    }
                    className={`w-full min-h-[44px] text-left rounded-xl px-3 py-2 flex items-center gap-3 border transition-colors ${
                      hideLabels
                        ? isRevealed
                          ? 'bg-teal-50/70 border-teal-200 dark:bg-teal-950/40 dark:border-teal-800'
                          : 'bg-[#FAF7F2] border-stone-200 hover:bg-stone-100 dark:bg-slate-950 dark:border-slate-800'
                        : 'bg-[#FAF7F2]/60 border-stone-200/70 dark:bg-slate-950/40 dark:border-slate-800/80 cursor-default'
                    }`}
                  >
                    <span className="font-mono-tabular font-semibold text-xs w-8 shrink-0 text-teal-800 dark:text-teal-300">
                      {lbl.num}
                    </span>
                    <span className="text-sm text-slate-800 dark:text-slate-200 flex-1">
                      {isRevealed ? lbl.name : 'Нажмите, чтобы проверить себя'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Fullscreen Zoom Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="relative max-w-4xl w-full rounded-3xl bg-[#FAF7F2] p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 mb-3">
              <div className="text-slate-900 font-semibold text-base">
                {activeDiagram.figureNumber}. {activeDiagram.title}
              </div>
              <button
                type="button"
                onClick={() => setZoomOpen(false)}
                aria-label="Закрыть увеличенное изображение"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-stone-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={resolvePublicAsset(activeDiagram.imagePath)}
              alt={activeDiagram.title}
              className="w-full h-auto object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
}
