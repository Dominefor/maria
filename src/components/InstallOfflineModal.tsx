import {
  CheckCircle2,
  Compass,
  Copy,
  Download,
  Share,
  Smartphone,
  Upload,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {useState} from 'react';
import type {StudyProgress} from '../types/study';
import {exportProgressJson, importProgressJson} from '../utils/quizEngine';

interface InstallOfflineModalProps {
  open: boolean;
  onClose: () => void;
  onRestartOnboarding: () => void;
  isIOS: boolean;
  isInstalled: boolean;
  canPromptNativeInstall: boolean;
  onNativeInstall: () => Promise<boolean>;
  isOnline: boolean;
  offlineReady: boolean;
  progress: StudyProgress;
  onImportProgress: (next: StudyProgress) => void;
}

export function InstallOfflineModal({
  open,
  onClose,
  onRestartOnboarding,
  isIOS,
  isInstalled,
  canPromptNativeInstall,
  onNativeInstall,
  isOnline,
  offlineReady,
  progress,
  onImportProgress,
}: InstallOfflineModalProps) {
  const [importText, setImportText] = useState('');
  const [backupMessage, setBackupMessage] = useState<{
    kind: 'ok' | 'err';
    text: string;
  } | null>(null);

  if (!open) return null;

  const handleCopyBackup = async () => {
    const json = exportProgressJson(progress);
    try {
      await navigator.clipboard.writeText(json);
      setBackupMessage({
        kind: 'ok',
        text: 'Код прогресса скопирован в буфер обмена — можно сохранить в «Заметках» на iPhone.',
      });
    } catch {
      setImportText(json);
      setBackupMessage({
        kind: 'ok',
        text: 'Код показан в поле ниже — выделите и скопируйте его.',
      });
    }
  };

  const handleDownloadBackup = () => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fedyukovich-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupMessage({
      kind: 'ok',
      text: 'Файл резервной копии сохранен на устройство.',
    });
  };

  const handleRestoreFromText = () => {
    const parsed = importProgressJson(importText.trim());
    if (!parsed) {
      setBackupMessage({
        kind: 'err',
        text: 'Не удалось прочитать резервную копию. Проверьте, что вставлен полный JSON.',
      });
      return;
    }
    onImportProgress(parsed);
    setImportText('');
    setBackupMessage({
      kind: 'ok',
      text: `Прогресс восстановлен: пройдено тем — ${parsed.completedTopicIds.length}, усвоено вопросов — ${parsed.masteredQuestionIds.length}.`,
    });
  };

  const handleFileUpload = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = importProgressJson(content);
      if (!parsed) {
        setBackupMessage({
          kind: 'err',
          text: 'Файл не содержит корректной резервной копии прогресса.',
        });
        return;
      }
      onImportProgress(parsed);
      setBackupMessage({
        kind: 'ok',
        text: `Прогресс загружен из файла: тем — ${parsed.completedTopicIds.length}, усвоено — ${parsed.masteredQuestionIds.length}.`,
      });
    };
    reader.readAsText(file);
  };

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
              Меню и параметры
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Установка на экран iPhone, офлайн-статус, резервная копия прогресса и повторный обзор
              возможностей.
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

        <div className="mt-4 rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm flex items-center gap-2">
              <Compass className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
              Краткий тур по разделам
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Показывает с подсветкой, где находятся конспекты, шпаргалки, атлас и тренажеры.
            </p>
          </div>
          <button
            type="button"
            onClick={onRestartOnboarding}
            className="min-h-[44px] px-4 rounded-xl border border-teal-700/30 dark:border-teal-500/40 bg-white dark:bg-slate-900 text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/40 text-xs font-semibold shrink-0 transition-colors"
          >
            Пройти тур заново
          </button>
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
                Выберите <strong>«На экран „Домой“»</strong> → нажмите <strong>«Добавить»</strong>.
                После первого открытия пособие будет открываться без интернета.
              </span>
            </li>
          </ol>
        </div>

        {/* Progress Backup & Restore */}
        <div className="mt-5 rounded-2xl border border-stone-200 dark:border-slate-800 bg-[#FAF7F2] dark:bg-slate-950/70 p-4 space-y-3">
          <div>
            <div className="font-semibold text-slate-900 dark:text-slate-100 text-sm">
              Резервная копия прогресса
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Сохраните пройденные темы, закладки и интервальное повторение на случай очистки Safari
              или смены iPhone.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="min-h-[44px] px-3 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Скачать файл (.json)
            </button>
            <button
              type="button"
              onClick={() => void handleCopyBackup()}
              className="min-h-[44px] px-3 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
            >
              <Copy className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Скопировать код
            </button>
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-slate-800 space-y-2">
            <label
              htmlFor="backup-restore-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Восстановить из кода или файла:
            </label>
            <textarea
              id="backup-restore-input"
              rows={2}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Вставьте скопированный JSON-код сюда..."
              className="w-full rounded-xl border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={handleRestoreFromText}
                className="min-h-[40px] px-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-45 text-white text-xs font-medium inline-flex items-center gap-1.5"
              >
                Восстановить из текста
              </button>
              <label className="min-h-[40px] px-3.5 rounded-xl border border-stone-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 hover:bg-stone-100 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                Загрузить файл
                <input
                  type="file"
                  accept=".json,application/json"
                  className="sr-only"
                  onChange={(e) => handleFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          {backupMessage && (
            <div
              className={`text-xs rounded-xl px-3 py-2 ${
                backupMessage.kind === 'ok'
                  ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                  : 'bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200'
              }`}
            >
              {backupMessage.text}
            </div>
          )}
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Источники материалов: учебники Н. И. Федюковича «Анатомия и физиология человека» (2003) и
          «Внутренние болезни» (2011), включая схемы, таблицы и Приложения 1–2.
        </p>
      </div>
    </div>
  );
}
