import {ArrowLeft, ArrowRight, Check, Compass, X} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import type {AppTab} from '../types/study';

interface TourStep {
  id: string;
  targetTourId: string;
  switchToTab?: AppTab;
  title: string;
  description: string;
  hint?: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'course-switch',
    targetTourId: 'course-switch',
    switchToTab: 'notes',
    title: 'Два учебника в одном пособии',
    description:
      'Переключайтесь между «Анатомией и физиологией человека» (2003) и «Внутренними болезнями» (2011). Конспекты, схемы и шпаргалки обновляются под выбранный курс.',
    hint: 'Кнопка в верхней панели всегда показывает, какой учебник открыт сейчас.',
  },
  {
    id: 'notes',
    targetTourId: 'tab-notes',
    switchToTab: 'notes',
    title: 'Конспекты с самопроверкой',
    description:
      'Краткие опорные пункты по страницам учебника. Внутри конспекта можно скрывать ключевые цифры и термины, сохранять важные блоки в избранное и отмечать изученные темы.',
  },
  {
    id: 'cheatsheets',
    targetTourId: 'tab-cheatsheets',
    switchToTab: 'cheatsheets',
    title: 'Шпаргалки и пары',
    description:
      'Быстрые таблицы норм, диет, черепных нервов и симптомов. Скрывайте правые столбцы для тренировки памяти или запускайте короткую игру в пары прямо из таблицы.',
  },
  {
    id: 'atlas',
    targetTourId: 'tab-atlas',
    switchToTab: 'atlas',
    title: 'Атлас схем и «Норма ↔ Патология»',
    description:
      '41 иллюстрация из учебников с интерактивными точками на рисунках, сравнением нормы с патологией и удобным увеличением двумя пальцами на iPhone.',
  },
  {
    id: 'quiz',
    targetTourId: 'tab-quiz',
    switchToTab: 'quiz',
    title: 'Тесты и умное повторение',
    description:
      '6 форматов заданий: выбор ответа, 3D-карточки со свайпами, схемы, «Покажи на рисунке», сопоставление пар и алгоритмы. Ошибки автоматически попадают в очередь повторения.',
    hint: 'Попробуйте кнопку «Быстрая 5-минутка» — она подбирает 8 вопросов по слабым и просроченным темам.',
  },
  {
    id: 'menu-tools',
    targetTourId: 'header-menu-tools',
    switchToTab: 'notes',
    title: 'Поиск, ночная тема и «Меню»',
    description:
      'Лупа ищет сразу по обоим учебникам. А в «Меню» можно добавить пособие на экран iPhone для работы без интернета, сохранить резервную копию прогресса и в любой момент пройти этот тур снова.',
  },
];

interface SpotRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface ViewportSize {
  width: number;
  height: number;
}

interface OnboardingTourProps {
  open: boolean;
  onChangeTab: (tab: AppTab) => void;
  onFinish: (markCompleted: boolean) => void;
}

function findVisibleTarget(tourId: string): HTMLElement | null {
  const candidates = document.querySelectorAll<HTMLElement>(`[data-tour-id="${tourId}"]`);
  for (const el of candidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function OnboardingTour({open, onChangeTab, onFinish}: OnboardingTourProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [spotRect, setSpotRect] = useState<SpotRect | null>(null);
  const [viewport, setViewport] = useState<ViewportSize>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  }));

  const step = TOUR_STEPS[stepIndex] ?? TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Reset to step 0 whenever tour opens
  useEffect(() => {
    if (open) {
      setStepIndex(0);
    }
  }, [open]);

  // Switch background tab when entering a step that showcases a specific section
  useEffect(() => {
    if (!open || !step.switchToTab) return;
    onChangeTab(step.switchToTab);
  }, [open, step.switchToTab, onChangeTab]);

  const measureTarget = useCallback(() => {
    if (!open) return;
    setViewport({
      width: window.innerWidth,
      height: window.innerHeight,
    });
    const target = findVisibleTarget(step.targetTourId);
    if (!target) {
      setSpotRect(null);
      return;
    }

    const rect = target.getBoundingClientRect();
    const outOfView = rect.top < 0 || rect.bottom > window.innerHeight;
    if (outOfView) {
      target.scrollIntoView({block: 'nearest', inline: 'nearest'});
    }
    const fresh = target.getBoundingClientRect();
    const pad = 6;
    const left = Math.max(4, fresh.left - pad);
    const top = Math.max(4, fresh.top - pad);
    const maxW = Math.max(0, window.innerWidth - left - 4);
    const maxH = Math.max(0, window.innerHeight - top - 4);
    setSpotRect({
      left,
      top,
      width: Math.min(fresh.width + pad * 2, maxW),
      height: Math.min(fresh.height + pad * 2, maxH),
    });
  }, [open, step.targetTourId]);

  useEffect(() => {
    if (!open) return;
    const rafId = window.requestAnimationFrame(() => measureTarget());
    const timerId = window.setTimeout(measureTarget, 80);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [open, measureTarget]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onFinish(true);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (stepIndex < TOUR_STEPS.length - 1) {
          setStepIndex((i) => i + 1);
        } else {
          onFinish(true);
        }
      } else if (e.key === 'ArrowLeft' && stepIndex > 0) {
        e.preventDefault();
        setStepIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, stepIndex, onFinish]);

  if (!open) return null;

  const isMobile = viewport.width < 640;
  const spotCenterY = spotRect ? spotRect.top + spotRect.height / 2 : 0;
  const spotInBottomHalf = spotRect ? spotCenterY > viewport.height * 0.52 : false;

  // Compute desktop popover card position clamped within viewport margins
  let desktopStyle: {top: number; left: number; width: number} | undefined;
  if (!isMobile) {
    const cardWidth = Math.min(410, viewport.width - 32);
    const approxCardHeight = 250;
    const margin = 16;
    if (spotRect) {
      const spotCenterX = spotRect.left + spotRect.width / 2;
      const clampedLeft = Math.min(
        Math.max(margin, spotCenterX - cardWidth / 2),
        viewport.width - cardWidth - margin
      );
      const preferAbove = spotInBottomHalf && spotRect.top > approxCardHeight + 24;
      const computedTop = preferAbove
        ? Math.max(margin, spotRect.top - approxCardHeight - 14)
        : Math.min(
            Math.max(margin, spotRect.top + spotRect.height + 14),
            viewport.height - approxCardHeight - margin
          );
      desktopStyle = {top: computedTop, left: clampedLeft, width: cardWidth};
    } else {
      desktopStyle = {
        top: Math.max(margin, (viewport.height - approxCardHeight) / 2),
        left: Math.max(margin, (viewport.width - cardWidth) / 2),
        width: cardWidth,
      };
    }
  }

  return (
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-tour-title"
    >
      {/* Dimmed backdrop with crisp SVG cutout spotlight around target element */}
      <svg
        className="fixed inset-0 w-full h-full pointer-events-auto"
        aria-hidden="true"
        onClick={() => onFinish(true)}
      >
        <defs>
          <mask id="onboarding-spotlight-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {spotRect && (
              <rect
                x={spotRect.left}
                y={spotRect.top}
                width={spotRect.width}
                height={spotRect.height}
                rx={14}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(11, 17, 26, 0.72)"
          mask="url(#onboarding-spotlight-mask)"
        />
        {spotRect && (
          <rect
            x={spotRect.left}
            y={spotRect.top}
            width={spotRect.width}
            height={spotRect.height}
            rx={14}
            fill="none"
            stroke="#14b8a6"
            strokeWidth="2.5"
          />
        )}
      </svg>

      {/* Tour Explanation Card */}
      <div
        style={desktopStyle}
        className={
          isMobile
            ? `fixed left-3 right-3 ${
                spotInBottomHalf ? 'top-3' : 'bottom-4 pb-safe'
              } rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 shadow-2xl p-4`
            : 'fixed rounded-2xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-700 shadow-2xl p-5 transition-[top,left] duration-200'
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
            <Compass className="w-4 h-4 shrink-0" />
            <span>
              Обзор пособия · {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onFinish(true)}
            aria-label="Закрыть обзор"
            className="min-h-[36px] min-w-[36px] -mr-1.5 -mt-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 hover:bg-stone-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step dots */}
        <div className="mt-2.5 flex items-center gap-1.5" aria-hidden="true">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              tabIndex={-1}
              onClick={() => setStepIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-6 bg-teal-700 dark:bg-teal-400'
                  : idx < stepIndex
                    ? 'w-2.5 bg-teal-600/45 dark:bg-teal-500/45'
                    : 'w-2 bg-stone-200 dark:bg-slate-700'
              }`}
            />
          ))}
        </div>

        <h2
          id="onboarding-tour-title"
          className="mt-3 font-serif-editorial text-lg font-semibold text-slate-900 dark:text-slate-50 leading-snug"
        >
          {step.title}
        </h2>

        <p className="mt-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          {step.description}
        </p>

        {step.hint && (
          <p className="mt-2 text-xs leading-relaxed text-teal-800 dark:text-teal-300 bg-teal-50/80 dark:bg-teal-950/40 border border-teal-200/70 dark:border-teal-800/60 rounded-xl px-3 py-2">
            {step.hint}
          </p>
        )}

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onFinish(true)}
            className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-slate-500 hover:text-slate-800 hover:bg-stone-100 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
          >
            Пропустить
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="min-h-[44px] px-3 rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-stone-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1 transition-colors"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Назад
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) {
                  onFinish(true);
                } else {
                  setStepIndex((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
                }
              }}
              className="min-h-[44px] px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              {isLast ? (
                <>
                  <Check className="w-4 h-4" />
                  Начать учёбу
                </>
              ) : (
                <>
                  Далее
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
