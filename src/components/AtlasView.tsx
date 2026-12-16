import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import type {
  DiagramComparison,
  DiagramHotspot,
  TextbookDiagram,
  TopicId,
  TopicSection,
} from '../types/study';
import {resolvePublicAsset} from '../utils/quizEngine';

interface AtlasViewProps {
  diagrams: TextbookDiagram[];
  allDiagrams: TextbookDiagram[];
  topics: TopicSection[];
  selectedTopicFilter: TopicId | 'all';
  externalDiagramJump?: {id: string; seq: number} | null;
  hotspotsByDiagram: Record<string, DiagramHotspot[]>;
  comparisons: DiagramComparison[];
  onChangeTopicFilter: (id: TopicId | 'all') => void;
  onStartImageQuiz: (topicId: TopicId | 'all') => void;
  onStartTopicQuiz: (topicId: TopicId) => void;
}

export function AtlasView({
  diagrams,
  allDiagrams,
  topics,
  selectedTopicFilter,
  externalDiagramJump,
  hotspotsByDiagram,
  comparisons,
  onChangeTopicFilter,
  onStartImageQuiz,
  onStartTopicQuiz,
}: AtlasViewProps) {
  const filteredDiagrams = useMemo(() => {
    if (selectedTopicFilter === 'all') return diagrams;
    return diagrams.filter((d) => d.topicId === selectedTopicFilter);
  }, [diagrams, selectedTopicFilter]);

  const [atlasMode, setAtlasMode] = useState<'explore' | 'compare'>('explore');
  const [selectedDiagramId, setSelectedDiagramId] = useState<string>(diagrams[0]?.id ?? '');
  const [hideLabels, setHideLabels] = useState(false);
  const [showPins, setShowPins] = useState(true);
  const [activePinNum, setActivePinNum] = useState<string | null>(null);
  const [revealedLabels, setRevealedLabels] = useState<Record<string, boolean>>({});
  const [labelSearch, setLabelSearch] = useState('');
  const [zoomOpen, setZoomOpen] = useState(false);
  const [selectedComparisonId, setSelectedComparisonId] = useState<string>(
    comparisons[0]?.id ?? ''
  );
  const [mobileComparePane, setMobileComparePane] = useState<'both' | 'normal' | 'pathology'>(
    'both'
  );

  // Zoom & Pan state inside modal
  const [zoomScale, setZoomScale] = useState(1);
  const [pan, setPan] = useState({x: 0, y: 0});
  const dragOriginRef = useRef<{x: number; y: number; startPanX: number; startPanY: number} | null>(
    null
  );
  const pinchStartRef = useRef<{dist: number; scale: number} | null>(null);
  const labelItemRefs = useRef<Record<string, HTMLLIElement | null>>({});

  useEffect(() => {
    if (externalDiagramJump?.id) {
      setAtlasMode('explore');
      setSelectedDiagramId(externalDiagramJump.id);
      setActivePinNum(null);
      setRevealedLabels({});
    }
  }, [externalDiagramJump]);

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
  const allDiagramMap = useMemo(
    () => new Map(allDiagrams.map((d) => [d.id, d])),
    [allDiagrams]
  );

  const availableTopics = useMemo(() => {
    const ids = new Set(diagrams.map((d) => d.topicId));
    return topics.filter((t) => ids.has(t.id));
  }, [diagrams, topics]);

  const currentHotspots = useMemo(() => {
    if (!activeDiagram) return [];
    return hotspotsByDiagram[activeDiagram.id] ?? [];
  }, [activeDiagram, hotspotsByDiagram]);

  const visibleLabels = useMemo(() => {
    if (!activeDiagram) return [];
    const q = labelSearch.trim().toLowerCase();
    if (!q) return activeDiagram.labels;
    return activeDiagram.labels.filter(
      (l) => l.name.toLowerCase().includes(q) || l.num.toLowerCase().includes(q)
    );
  }, [activeDiagram, labelSearch]);

  const activeComparison = useMemo(
    () => comparisons.find((c) => c.id === selectedComparisonId) ?? comparisons[0],
    [comparisons, selectedComparisonId]
  );

  const handleSelectDiagram = (id: string) => {
    setSelectedDiagramId(id);
    setRevealedLabels({});
    setLabelSearch('');
    setActivePinNum(null);
  };

  const stepDiagram = (delta: number) => {
    if (filteredDiagrams.length <= 1) return;
    const nextIdx = (activeIdx + delta + filteredDiagrams.length) % filteredDiagrams.length;
    handleSelectDiagram(filteredDiagrams[nextIdx].id);
  };

  const handleSelectPin = (num: string) => {
    if (!activeDiagram) return;
    setActivePinNum(num);
    const key = `${activeDiagram.id}-${num}`;
    if (hideLabels) {
      setRevealedLabels((prev) => ({...prev, [key]: true}));
    }
    const targetEl = labelItemRefs.current[num];
    targetEl?.scrollIntoView({block: 'nearest', behavior: 'smooth'});
  };

  const openZoomModal = () => {
    setZoomScale(1);
    setPan({x: 0, y: 0});
    setZoomOpen(true);
  };

  const adjustZoom = (delta: number) => {
    setZoomScale((prev) => {
      const next = Math.min(3.5, Math.max(1, Number((prev + delta).toFixed(2))));
      if (next === 1) setPan({x: 0, y: 0});
      return next;
    });
  };

  if (!activeDiagram) {
    return null;
  }

  return (
    <div className="space-y-5">
      {/* Atlas mode switch + quick actions */}
      <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="Режим работы с атласом"
            className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-xl bg-[#FAF7F2] dark:bg-slate-950 p-1 border border-stone-200 dark:border-slate-800 gap-1 sm:gap-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={atlasMode === 'explore'}
              onClick={() => setAtlasMode('explore')}
              className={`min-h-[40px] px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                atlasMode === 'explore'
                  ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-sm'
                  : 'text-slate-700 hover:bg-stone-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Crosshair className="w-4 h-4 shrink-0" />
              <span className="truncate">Изучение схем</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={atlasMode === 'compare'}
              onClick={() => setAtlasMode('compare')}
              className={`min-h-[40px] px-2.5 sm:px-3.5 rounded-lg text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors ${
                atlasMode === 'compare'
                  ? 'bg-teal-700 text-white dark:bg-teal-600 shadow-sm'
                  : 'text-slate-700 hover:bg-stone-200/60 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4 shrink-0" />
              <span className="truncate">Норма ↔ Патология ({comparisons.length})</span>
            </button>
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

        {atlasMode === 'explore' && (
          <div className="flex flex-col md:flex-row md:items-center gap-2.5 pt-2 border-t border-stone-100 dark:border-slate-800">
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
        )}
      </div>

      {atlasMode === 'compare' && activeComparison ? (
        <div className="space-y-5">
          {/* Comparison selector strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {comparisons.map((cmp) => {
              const selected = cmp.id === activeComparison.id;
              return (
                <button
                  key={cmp.id}
                  type="button"
                  onClick={() => setSelectedComparisonId(cmp.id)}
                  className={`min-h-[60px] text-left rounded-2xl p-3.5 border transition-colors ${
                    selected
                      ? 'bg-teal-700 border-teal-700 text-white dark:bg-teal-600 dark:border-teal-600'
                      : 'bg-white border-stone-200 text-slate-800 hover:bg-stone-100 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="text-sm font-semibold leading-snug">{cmp.title}</div>
                  <div
                    className={`text-xs mt-1 leading-snug ${
                      selected ? 'text-teal-100' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {cmp.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {(() => {
            const normalDiag = allDiagramMap.get(activeComparison.normalDiagramId);
            const pathDiag = allDiagramMap.get(activeComparison.pathologyDiagramId);
            return (
              <section className="rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-5 sm:p-6 shadow-sm space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                      {activeComparison.sourceRef}
                    </div>
                    <h2 className="mt-1 font-serif-editorial text-xl sm:text-2xl font-semibold text-slate-900 dark:text-slate-50">
                      {activeComparison.title}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                      {activeComparison.subtitle}
                    </p>
                  </div>

                  {pathDiag && (
                    <button
                      type="button"
                      onClick={() => onStartTopicQuiz(pathDiag.topicId)}
                      className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-medium inline-flex items-center gap-2 shrink-0"
                    >
                      <Play className="w-4 h-4" />
                      Проверить по теме
                    </button>
                  )}
                </div>

                {/* Mobile quick view switch */}
                <div className="md:hidden grid grid-cols-3 gap-1.5 rounded-xl bg-[#FAF7F2] dark:bg-slate-950 p-1 border border-stone-200 dark:border-slate-800">
                  {(
                    [
                      {id: 'both', label: 'Обе схемы'},
                      {id: 'normal', label: 'Норма'},
                      {id: 'pathology', label: 'Патология'},
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setMobileComparePane(opt.id)}
                      className={`min-h-[38px] rounded-lg text-xs font-medium ${
                        mobileComparePane === opt.id
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {normalDiag && mobileComparePane !== 'pathology' && (
                    <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/80 dark:bg-slate-950/60 p-4 flex flex-col">
                      <div className="text-xs font-semibold uppercase tracking-wide text-emerald-800 dark:text-emerald-300">
                        В норме · {normalDiag.figureNumber}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 mb-3">
                        {normalDiag.title}
                      </div>
                      <div className="rounded-xl bg-white border border-stone-200 p-2.5 flex items-center justify-center flex-1">
                        <img
                          src={resolvePublicAsset(normalDiag.imagePath)}
                          alt={normalDiag.title}
                          className="max-h-[300px] w-auto max-w-full object-contain"
                        />
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        {activeComparison.normalSummary}
                      </p>
                    </div>
                  )}

                  {pathDiag && mobileComparePane !== 'normal' && (
                    <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/80 dark:bg-slate-950/60 p-4 flex flex-col">
                      <div className="text-xs font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-300">
                        При патологии · {pathDiag.figureNumber}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 mb-3">
                        {pathDiag.title}
                      </div>
                      <div className="rounded-xl bg-white border border-stone-200 p-2.5 flex items-center justify-center flex-1">
                        <img
                          src={resolvePublicAsset(pathDiag.imagePath)}
                          alt={pathDiag.title}
                          className="max-h-[300px] w-auto max-w-full object-contain"
                        />
                      </div>
                      <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                        {activeComparison.pathologySummary}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            );
          })()}
        </div>
      ) : (
        /* Two-zone interactive diagram explorer */
        <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
          {/* Left: Illustration Plate with clickable hotspots */}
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

              <div className="flex items-center gap-1.5 shrink-0">
                {currentHotspots.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowPins((v) => !v)}
                    aria-pressed={showPins}
                    title="Показать или скрыть интерактивные метки на рисунке"
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors ${
                      showPins
                        ? 'bg-teal-50 border-teal-300 text-teal-900 dark:bg-teal-950/50 dark:border-teal-700 dark:text-teal-200'
                        : 'border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Crosshair className="w-4 h-4" />
                    <span className="hidden sm:inline">Точки</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={openZoomModal}
                  aria-label="Увеличить рисунок"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800"
                >
                  <Maximize2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="rounded-2xl bg-[#FAF7F2] border border-stone-200 dark:border-slate-700 p-3 flex items-center justify-center overflow-hidden">
              <div className="relative inline-block max-w-full">
                <img
                  src={resolvePublicAsset(activeDiagram.imagePath)}
                  alt={`${activeDiagram.figureNumber}. ${activeDiagram.title}`}
                  onClick={openZoomModal}
                  className="block max-h-[540px] w-auto max-w-full h-auto object-contain select-none cursor-zoom-in"
                />
                {showPins &&
                  currentHotspots.map((spot, idx) => {
                    const isFocused = activePinNum === spot.num;
                    const shortPinText = spot.num.length > 5 ? String(idx + 1) : spot.num;
                    return (
                      <button
                        key={spot.num}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectPin(spot.num);
                        }}
                        title={spot.num}
                        aria-label={`Обозначение ${spot.num}`}
                        style={{left: `${spot.x}%`, top: `${spot.y}%`}}
                        className={`absolute -translate-x-1/2 -translate-y-1/2 min-w-[24px] h-[24px] px-1 rounded-full font-mono-tabular text-[11px] font-bold border shadow-md transition-transform flex items-center justify-center ${
                          isFocused
                            ? 'bg-teal-700 text-white border-white scale-125 ring-4 ring-teal-500/40 z-20'
                            : 'bg-white/95 text-teal-900 border-teal-700 hover:scale-115 hover:bg-teal-700 hover:text-white z-10'
                        }`}
                      >
                        {shortPinText}
                      </button>
                    );
                  })}
              </div>
            </div>

            {currentHotspots.length > 0 && showPins && (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">
                Нажмите на любую точку на схеме — строка в списке справа подсветится (и наоборот).
              </p>
            )}

            {activeDiagram.note && (
              <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                {activeDiagram.note}
              </p>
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
                const hasHotspot = currentHotspots.some((h) => h.num === lbl.num);
                const isActive = activePinNum === lbl.num;
                return (
                  <li
                    key={lbl.num}
                    ref={(el) => {
                      labelItemRefs.current[lbl.num] = el;
                    }}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => hasHotspot && setActivePinNum(lbl.num)}
                      onClick={() => {
                        if (hasHotspot) {
                          setActivePinNum((prev) => (prev === lbl.num ? null : lbl.num));
                        }
                        if (hideLabels) {
                          setRevealedLabels((prev) => ({...prev, [key]: !prev[key]}));
                        }
                      }}
                      className={`w-full min-h-[44px] text-left rounded-xl px-3 py-2 flex items-center gap-3 border transition-colors ${
                        isActive
                          ? 'bg-teal-50 border-teal-500 ring-2 ring-teal-500/20 dark:bg-teal-950/50 dark:border-teal-500'
                          : hideLabels
                            ? isRevealed
                              ? 'bg-teal-50/70 border-teal-200 dark:bg-teal-950/40 dark:border-teal-800'
                              : 'bg-[#FAF7F2] border-stone-200 hover:bg-stone-100 dark:bg-slate-950 dark:border-slate-800'
                            : 'bg-[#FAF7F2]/60 border-stone-200/70 hover:bg-stone-100/80 dark:bg-slate-950/40 dark:border-slate-800/80 dark:hover:bg-slate-900'
                      }`}
                    >
                      <span className="font-mono-tabular font-semibold text-xs w-9 shrink-0 text-teal-800 dark:text-teal-300">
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
      )}

      {/* Fullscreen Pinch-to-Zoom & Drag-Pan Modal */}
      {zoomOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
          onClick={() => setZoomOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`Увеличенное изображение: ${activeDiagram.title}`}
        >
          <div
            className="relative max-w-5xl w-full rounded-3xl bg-[#FAF7F2] p-3 sm:p-5 shadow-2xl flex flex-col max-h-[92vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="text-slate-900 font-semibold text-sm sm:text-base truncate flex-1 min-w-[180px]">
                {activeDiagram.figureNumber}. {activeDiagram.title}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => adjustZoom(-0.5)}
                  disabled={zoomScale <= 1}
                  aria-label="Уменьшить масштаб"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-300 bg-white text-slate-800 disabled:opacity-40 hover:bg-stone-100"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono-tabular text-xs font-semibold text-slate-700 w-12 text-center">
                  {Math.round(zoomScale * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => adjustZoom(0.5)}
                  disabled={zoomScale >= 3.5}
                  aria-label="Увеличить масштаб"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-300 bg-white text-slate-800 disabled:opacity-40 hover:bg-stone-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoomScale(1);
                    setPan({x: 0, y: 0});
                  }}
                  aria-label="Сбросить масштаб"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-stone-300 bg-white text-slate-800 hover:bg-stone-100"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomOpen(false)}
                  aria-label="Закрыть увеличенное изображение"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-700 hover:bg-stone-200"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              onWheel={(e) => {
                e.preventDefault();
                adjustZoom(e.deltaY < 0 ? 0.25 : -0.25);
              }}
              onPointerDown={(e) => {
                if (zoomScale <= 1) return;
                dragOriginRef.current = {
                  x: e.clientX,
                  y: e.clientY,
                  startPanX: pan.x,
                  startPanY: pan.y,
                };
              }}
              onPointerMove={(e) => {
                if (!dragOriginRef.current) return;
                setPan({
                  x: dragOriginRef.current.startPanX + (e.clientX - dragOriginRef.current.x),
                  y: dragOriginRef.current.startPanY + (e.clientY - dragOriginRef.current.y),
                });
              }}
              onPointerUp={() => {
                dragOriginRef.current = null;
              }}
              onPointerCancel={() => {
                dragOriginRef.current = null;
              }}
              onTouchStart={(e) => {
                if (e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  pinchStartRef.current = {dist: Math.hypot(dx, dy), scale: zoomScale};
                }
              }}
              onTouchMove={(e) => {
                if (e.touches.length === 2 && pinchStartRef.current) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const dist = Math.hypot(dx, dy);
                  const nextScale = Math.min(
                    3.5,
                    Math.max(1, Number(((dist / pinchStartRef.current.dist) * pinchStartRef.current.scale).toFixed(2)))
                  );
                  setZoomScale(nextScale);
                  if (nextScale === 1) setPan({x: 0, y: 0});
                }
              }}
              onTouchEnd={() => {
                pinchStartRef.current = null;
              }}
              className="flex-1 overflow-hidden rounded-2xl bg-white border border-stone-200 flex items-center justify-center touch-none select-none min-h-[340px]"
            >
              <img
                src={resolvePublicAsset(activeDiagram.imagePath)}
                alt={activeDiagram.title}
                draggable={false}
                style={{
                  transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoomScale})`,
                }}
                className={`max-h-[72vh] w-auto max-w-full object-contain transition-transform duration-75 ${
                  zoomScale > 1 ? 'cursor-grab active:cursor-grabbing' : 'cursor-zoom-in'
                }`}
                onDoubleClick={() => adjustZoom(zoomScale > 1 ? -zoomScale + 1 : 1)}
              />
            </div>

            <div className="mt-2 text-xs text-slate-500 text-center">
              На iPhone можно раздвигать двумя пальцами (pinch-to-zoom) или нажимать «+» / «−».
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
