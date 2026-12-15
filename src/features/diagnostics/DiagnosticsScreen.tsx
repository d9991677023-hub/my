import { StatusRow } from '../../components/StatusRow';
import { formatBytes } from '../../utils/diagnostics';
import { useDiagnostics } from './useDiagnostics';

export function DiagnosticsScreen() {
  const { displayMode, isOnline, swInfo, storage, updateCheck, checkForUpdates } =
    useDiagnostics();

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
    <main className="safe-area-shell mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-6">
      <div className="space-y-5">
        <header className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center gap-3">
            <img
              src="./pwa-192x192.png"
              alt="Иконка Карманный сканер"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl shadow-sm"
            />
            <div>
              <h1 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50">
                Карманный сканер
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Спринт 0 · Диагностика PWA
              </p>
            </div>
          </div>
          <span className="rounded-full bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white dark:bg-sky-500/20 dark:text-sky-300 dark:ring-1 dark:ring-sky-400/30">
            v{__APP_VERSION__}
          </span>
        </header>

        <section aria-label="Диагностика системы" className="space-y-3">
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
            detail="Версия из package.json · Скелет PWA готов к деплою на GitHub Pages."
          />
        </section>

        {displayMode === 'browser' ? (
          <aside className="rounded-2xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs leading-relaxed text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/40 dark:text-sky-200">
            Для установки на iPhone откройте меню <strong>«Поделиться»</strong> в
            Safari и выберите <strong>«На экран «Домой»»</strong>.
          </aside>
        ) : null}
      </div>

      <footer className="space-y-2.5 pt-2">
        <button
          type="button"
          onClick={() => void checkForUpdates()}
          disabled={updateCheck.checking}
          className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white shadow-sm transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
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
    </main>
  );
}
