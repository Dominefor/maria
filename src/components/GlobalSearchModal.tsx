import {
  BookOpen,
  CheckSquare,
  FileSpreadsheet,
  ScanSearch,
  Search,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ALL_CHEAT_SHEETS,
  ALL_DIAGRAMS,
  ALL_QUESTIONS,
  ALL_TOPICS,
} from '../data/catalog';
import type {CourseId, QuizQuestion, TopicId} from '../types/study';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  onSelectNote: (course: CourseId, topicId: TopicId) => void;
  onSelectCheatSheet: (course: CourseId, topicId: TopicId) => void;
  onSelectDiagram: (course: CourseId, diagramId: string) => void;
  onSelectQuestion: (question: QuizQuestion) => void;
}

export function GlobalSearchModal({
  open,
  onClose,
  onSelectNote,
  onSelectCheatSheet,
  onSelectDiagram,
  onSelectQuestion,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      const timer = window.setTimeout(() => {
        inputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) {
      return {
        topics: [] as typeof ALL_TOPICS,
        cheats: [] as typeof ALL_CHEAT_SHEETS,
        diagrams: [] as typeof ALL_DIAGRAMS,
        questions: [] as typeof ALL_QUESTIONS,
      };
    }

    const topics = ALL_TOPICS.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.shortTitle.toLowerCase().includes(q) ||
        t.summaryLead.toLowerCase().includes(q) ||
        t.keyPoints.some(
          (kp) =>
            kp.heading.toLowerCase().includes(q) ||
            kp.bullets.some((b) => b.toLowerCase().includes(q))
        )
    ).slice(0, 6);

    const cheats = ALL_CHEAT_SHEETS.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.subtitle.toLowerCase().includes(q) ||
        (c.rows?.some((r) => r.some((cell) => cell.toLowerCase().includes(q))) ?? false) ||
        (c.items?.some(
          (i) =>
            i.term.toLowerCase().includes(q) ||
            i.value.toLowerCase().includes(q) ||
            (i.note?.toLowerCase().includes(q) ?? false)
        ) ?? false)
    ).slice(0, 6);

    const diagrams = ALL_DIAGRAMS.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.figureNumber.toLowerCase().includes(q) ||
        d.labels.some((l) => l.name.toLowerCase().includes(q))
    ).slice(0, 6);

    const questions = ALL_QUESTIONS.filter(
      (item) =>
        item.prompt.toLowerCase().includes(q) ||
        item.answerText.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q)
    ).slice(0, 6);

    return {topics, cheats, diagrams, questions};
  }, [query]);

  if (!open) return null;

  const totalFound =
    results.topics.length +
    results.cheats.length +
    results.diagrams.length +
    results.questions.length;

  const courseName = (course?: CourseId) => (course === 'pathology' ? 'Патология' : 'Анатомия');

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-6 pt-6 sm:pt-14"
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-search-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-3xl border border-stone-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden flex flex-col max-h-[84vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-3 sm:p-4 border-b border-stone-200 dark:border-slate-800 flex items-center gap-2.5">
          <Search className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0 ml-1" />
          <input
            ref={inputRef}
            id="global-search-title"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по обоим учебникам: орган, диета, ЭКГ, норма, симптом..."
            className="flex-1 min-h-[44px] bg-transparent text-sm sm:text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть поиск"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-stone-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {query.trim().length < 2 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Введите от 2 букв — поиск сразу проверит конспекты, шпаргалки, 41 схему и 213 заданий обоих учебников.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {['инфаркт', 'атлант', 'диета', 'анемия', 'ЭКГ', 'кома', 'почка'].map((hint) => (
                  <button
                    key={hint}
                    type="button"
                    onClick={() => setQuery(hint)}
                    className="min-h-[36px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-[#FAF7F2] dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-stone-100 dark:hover:bg-slate-800"
                  >
                    {hint}
                  </button>
                ))}
              </div>
            </div>
          ) : totalFound === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              По запросу «{query.trim()}» ничего не найдено.
            </p>
          ) : (
            <>
              {results.topics.length > 0 && (
                <section>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    <BookOpen className="w-3.5 h-3.5" />
                    Конспекты ({results.topics.length})
                  </div>
                  <div className="space-y-1.5">
                    {results.topics.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectNote(t.course ?? 'anatomy', t.id);
                          onClose();
                        }}
                        className="w-full min-h-[48px] text-left rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/70 dark:bg-slate-950/60 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 px-4 py-2.5 transition-colors"
                      >
                        <div className="text-xs font-mono-tabular text-teal-800 dark:text-teal-300">
                          {courseName(t.course)} · Раздел {t.order} · {t.pagesRange}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {t.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.cheats.length > 0 && (
                <section>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    Шпаргалки и справочники ({results.cheats.length})
                  </div>
                  <div className="space-y-1.5">
                    {results.cheats.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          onSelectCheatSheet(c.course ?? 'anatomy', c.topicId);
                          onClose();
                        }}
                        className="w-full min-h-[48px] text-left rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/70 dark:bg-slate-950/60 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 px-4 py-2.5 transition-colors"
                      >
                        <div className="text-xs font-mono-tabular text-teal-800 dark:text-teal-300">
                          {courseName(c.course)} · {c.pagesRef}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {c.title}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400 truncate">
                          {c.subtitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.diagrams.length > 0 && (
                <section>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    <ScanSearch className="w-3.5 h-3.5" />
                    Схемы учебников ({results.diagrams.length})
                  </div>
                  <div className="space-y-1.5">
                    {results.diagrams.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => {
                          onSelectDiagram(d.course ?? 'anatomy', d.id);
                          onClose();
                        }}
                        className="w-full min-h-[48px] text-left rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/70 dark:bg-slate-950/60 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 px-4 py-2.5 transition-colors"
                      >
                        <div className="text-xs font-mono-tabular text-teal-800 dark:text-teal-300">
                          {courseName(d.course)} · {d.figureNumber} · стр. {d.pdfPage}
                        </div>
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {d.title}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {results.questions.length > 0 && (
                <section>
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
                    <CheckSquare className="w-3.5 h-3.5" />
                    Вопросы и тренажеры ({results.questions.length})
                  </div>
                  <div className="space-y-1.5">
                    {results.questions.map((qItem) => (
                      <button
                        key={qItem.id}
                        type="button"
                        onClick={() => {
                          onSelectQuestion(qItem);
                          onClose();
                        }}
                        className="w-full min-h-[48px] text-left rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2]/70 dark:bg-slate-950/60 hover:bg-teal-50/70 dark:hover:bg-teal-950/40 px-4 py-2.5 transition-colors"
                      >
                        <div className="text-xs font-mono-tabular text-teal-800 dark:text-teal-300">
                          {courseName(qItem.course)} · {qItem.sourceRef}
                        </div>
                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                          {qItem.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
