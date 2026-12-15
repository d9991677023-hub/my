import { useEffect } from 'react';
import { StatusRow } from '../../components/StatusRow';
import { formatBytes } from '../../utils/diagnostics';
import type { DiagnosticsState } from './useDiagnostics';

interface DiagnosticsSheetProps {
  open: boolean;
  onClose: () => void;
  diagnostics: DiagnosticsState;
}

export function DiagnosticsSheet({
  open,
  onClose,
  diagnostics,
}: DiagnosticsSheetProps) {
  const {
    displayMode,
    isOnline,
    swInfo,
    storage,
    updateCheck,
    checkForUpdates,
    verifyConnectivity,
  } = diagnostics;

  useEffect(() => {
    if (!open) {
      return;
    }
    void verifyConnectivity();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, verifyConnectivity]);

  if (!open) {
    return null;
  }

  const swLabel =
    swInfo.status === 'active'
      ? 'Активен'
      : swInfo.status === 'unsupported'
        ? 'Не поддерживается'
        : 'Не активен';

  const swTone =
    swInfo.status === 'active'
      ? 'emerald'
      : swInfo.status === 'unsupported'
        ? 'rose'
        : 'amber';

  const storageValue =
    storage.persistence === 'persisted'
      ? 'Постоянное (защищено)'
      : storage.persistence === 'not-persisted'
        ? 'Временное (может очищаться)'
        : storage.persistence === 'checking'
          ? 'Проверка…'
          : 'Не поддерживается';

  const storageBadge =
    storage.persistence === 'persisted'
      ? 'Persist: Да'
      : storage.persistence === 'not-persisted'
        ? 'Persist: Нет'
        : storage.persistence === 'checking'
          ? 'Запрос'
          : 'Н/Д';

  const storageTone =
    storage.persistence === 'persisted'
      ? 'emerald'
      : storage.persistence === 'checking'
        ? 'slate'
        : 'amber';

  const quotaDetail =
    storage.quotaBytes !== null
      ? `Доступно: ${formatBytes(storage.availableBytes)} из ${formatBytes(storage.quotaBytes)} · Занято: ${formatBytes(storage.usageBytes)}`
      : 'Информация о квоте хранилища недоступна в текущем браузере';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-sheet-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <img
              src="./pwa-192x192.png"
              alt="Иконка Карманный сканер"
              width={40}
              height={40}
              className="h-10 w-10 shrink-0 rounded-xl shadow-xs"
            />
            <div>
              <h2
                id="diagnostics-sheet-title"
                className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-50"
              >
                Диагностика PWA
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Карманный сканер · v{__APP_VERSION__}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть диагностику"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-95 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
            </svg>
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-4">
          <StatusRow
            label="Режим запуска"
            value={
              displayMode === 'standalone'
                ? 'Standalone (установлено на экран «Домой»)'
                : 'Браузер'
            }
            badge={displayMode === 'standalone' ? 'Standalone' : 'Браузер'}
            tone={displayMode === 'standalone' ? 'emerald' : 'slate'}
            detail={
              displayMode === 'standalone'
                ? 'Приложение запущено в полноэкранном режиме без адресной строки.'
                : 'Запущено во вкладке браузера. Можно установить на экран «Домой».'
            }
          />

          <StatusRow
            label="Статус сети"
            value={isOnline ? 'Онлайн' : 'Офлайн'}
            badge={isOnline ? 'В сети' : 'Автономно'}
            tone={isOnline ? 'emerald' : 'rose'}
            detail={
              isOnline
                ? 'Есть подключение к сети.'
                : 'Подключение отсутствует — приложение работает локально.'
            }
          />

          <StatusRow
            label="Service Worker"
            value={swLabel}
            badge={swInfo.status === 'active' ? 'SW активен' : 'SW выкл'}
            tone={swTone}
            detail={swInfo.detail}
          />

          <StatusRow
            label="Постоянное хранилище"
            value={storageValue}
            badge={storageBadge}
            tone={storageTone}
            detail={quotaDetail}
          />

          <StatusRow
            label="Версия сборки"
            value={`v${__APP_VERSION__}`}
            badge="Local-First"
            tone="slate"
            detail="Версия из package.json · Данные хранятся локально в IndexedDB."
          />

          {displayMode === 'browser' ? (
            <aside className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
              Для установки на iPhone откройте меню <strong>«Поделиться»</strong> в
              Safari и выберите <strong>«На экран «Домой»»</strong>.
            </aside>
          ) : null}
        </div>

        <footer className="shrink-0 space-y-2 border-t border-slate-200/80 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] dark:border-slate-800 dark:bg-slate-900/90">
          <button
            type="button"
            onClick={() => void checkForUpdates()}
            disabled={updateCheck.checking}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white shadow-xs transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
          >
            {updateCheck.checking ? 'Проверка обновления…' : 'Проверить обновление'}
          </button>

          {updateCheck.message ? (
            <p
              role="status"
              aria-live="polite"
              className="text-center text-xs text-slate-600 dark:text-slate-400"
            >
              {updateCheck.message}
            </p>
          ) : null}
        </footer>
      </div>
    </div>
  );
}
