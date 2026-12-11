import {CheckCircle2, Download, Share, Smartphone, Wifi, WifiOff, X} from 'lucide-react';

interface InstallOfflineModalProps {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
  isInstalled: boolean;
  canPromptNativeInstall: boolean;
  onNativeInstall: () => Promise<boolean>;
  isOnline: boolean;
  offlineReady: boolean;
}

export function InstallOfflineModal({
  open,
  onClose,
  isIOS,
  isInstalled,
  canPromptNativeInstall,
  onNativeInstall,
  isOnline,
  offlineReady,
}: InstallOfflineModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="offline-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 shadow-2xl p-6 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 rounded-full bg-stone-300 dark:bg-slate-700 mx-auto mb-4 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="offline-modal-title"
              className="text-xl font-semibold text-slate-900 dark:text-slate-100"
            >
              На экран iPhone и офлайн-доступ
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Все конспекты, шпаргалки, 27 схем из учебника и тесты кэшируются на устройстве.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-stone-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/60 p-3.5 flex items-center gap-3">
            {isOnline ? (
              <Wifi className="w-5 h-5 text-teal-700 dark:text-teal-400 shrink-0" />
            ) : (
              <WifiOff className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <div className="text-sm">
              <div className="font-medium text-slate-900 dark:text-slate-100">
                {isOnline ? 'Подключение активно' : 'Автономный режим'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {isOnline ? 'Синхронизация кэша доступна' : 'Работает из памяти устройства'}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/60 p-3.5 flex items-center gap-3">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 ${
                offlineReady
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            />
            <div className="text-sm">
              <div className="font-medium text-slate-900 dark:text-slate-100">
                {offlineReady ? 'Готово к работе без сети' : 'Подготовка офлайн-кэша'}
              </div>
              <div className="text-xs text-slate-600 dark:text-slate-400">
                {isInstalled ? 'Открыто как приложение' : 'Прогресс хранится локально'}
              </div>
            </div>
          </div>
        </div>

        {canPromptNativeInstall && !isInstalled && (
          <button
            type="button"
            onClick={() => void onNativeInstall()}
            className="mt-5 w-full min-h-[48px] rounded-2xl bg-teal-700 hover:bg-teal-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Установить как приложение на устройство
          </button>
        )}

        <div className="mt-5 rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/70 p-4">
          <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100 text-sm">
            <Smartphone className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            Как добавить на экран «Домой» на iPhone {isIOS ? '(текущее устройство)' : '(Safari)'}
          </div>
          <ol className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
            <li className="flex gap-2.5">
              <span className="font-mono-tabular font-semibold text-teal-800 dark:text-teal-300">
                1.
              </span>
              <span>Откройте это пособие в браузере Safari (не во встроенном просмотре мессенджера).</span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono-tabular font-semibold text-teal-800 dark:text-teal-300">
                2.
              </span>
              <span className="flex flex-wrap items-center gap-1">
                Нажмите кнопку «Поделиться»
                <Share className="w-4 h-4 inline text-teal-700 dark:text-teal-400" />
                на нижней панели Safari.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="font-mono-tabular font-semibold text-teal-800 dark:text-teal-300">
                3.
              </span>
              <span>
                Выберите <strong>«На экран „Домой“»</strong> → нажмите <strong>«Добавить»</strong>. После
                первого открытия пособие будет открываться без интернета.
              </span>
            </li>
          </ol>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Источник материалов: учебник Н. И. Федюковича «Анатомия и физиология человека» (по
          приложенному изданию для медицинских колледжей и училищ), включая схемы, таблицы 1–6 и
          Приложение 1.
        </p>
      </div>
    </div>
  );
}
