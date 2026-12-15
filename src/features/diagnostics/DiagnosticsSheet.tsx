import { useEffect, useState, type FormEvent } from 'react';
import { StatusRow } from '../../components/StatusRow';
import { formatBytes } from '../../utils/diagnostics';
import type { ThemeMode } from '../../utils/theme';
import type { AutoTagSettingsController } from '../settings/useAutoTagSettings';
import { StorageBackupPanel } from './StorageBackupPanel';
import type { DiagnosticsState } from './useDiagnostics';

interface DiagnosticsSheetProps {
  open: boolean;
  onClose: () => void;
  diagnostics: DiagnosticsState;
  autoTagController: AutoTagSettingsController;
  theme: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  lastBackupAt: number | null;
  onBackupCompleted: (timestamp: number) => void;
}

type SettingsTab = 'diagnostics' | 'autotags' | 'storage';

const THEME_OPTIONS: ReadonlyArray<{ value: ThemeMode; label: string }> = [
  { value: 'system', label: 'Системная' },
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

export function DiagnosticsSheet({
  open,
  onClose,
  diagnostics,
  autoTagController,
  theme,
  onChangeTheme,
  lastBackupAt,
  onBackupCompleted,
}: DiagnosticsSheetProps) {
  const {
    displayMode,
    isOnline,
    swInfo,
    storage,
    updateCheck,
    checkForUpdates,
    verifyConnectivity,
    refreshStorage,
  } = diagnostics;

  const { settings, setEnabled, addRule, removeRule, resetDefaults } =
    autoTagController;

  const [activeTab, setActiveTab] = useState<SettingsTab>('diagnostics');
  const [keywordInput, setKeywordInput] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [ruleError, setRuleError] = useState<string | null>(null);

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

  const handleAddRule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const added = addRule(keywordInput, tagInput);
    if (!added) {
      setRuleError('Укажите ключевое слово и корректный тег.');
      return;
    }
    setKeywordInput('');
    setTagInput('');
    setRuleError(null);
  };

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

  const titleText =
    activeTab === 'diagnostics'
      ? 'Диагностика PWA'
      : activeTab === 'autotags'
        ? 'Настройки авто-тегов'
        : 'Память и бэкап';

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-sheet-title"
      onClick={onClose}
    >
      <div
        className="animate-sheet-up flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-slate-50 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-950"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="shrink-0 border-b border-slate-200/80 bg-white px-4 pt-3.5 pb-3 dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex items-center justify-between gap-3">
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
                  {titleText}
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
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 active:scale-[0.98] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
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
          </div>

          <div
            role="tablist"
            aria-label="Разделы настроек"
            className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'diagnostics'}
              onClick={() => setActiveTab('diagnostics')}
              className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'diagnostics'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Диагностика
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'autotags'}
              onClick={() => setActiveTab('autotags')}
              className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'autotags'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Авто-теги
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'storage'}
              onClick={() => setActiveTab('storage')}
              className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition sm:text-sm ${
                activeTab === 'storage'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              Память
            </button>
          </div>
        </header>

        {activeTab === 'diagnostics' ? (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-4">
              <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
                <p className="text-xs font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Тема оформления
                </p>
                <div
                  role="group"
                  aria-label="Выбор темы оформления"
                  className="mt-2 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800"
                >
                  {THEME_OPTIONS.map((option) => {
                    const active = theme === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangeTheme(option.value)}
                        className={`min-h-11 rounded-xl px-2 text-xs font-semibold transition active:scale-[0.98] ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-50'
                            : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>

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
                className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-sky-500 dark:text-slate-950"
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
          </>
        ) : activeTab === 'autotags' ? (
          <>
            <div className="flex-1 space-y-4 overflow-y-auto overscroll-y-contain p-4">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    Автоматические теги
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Системные (#скан, #голос, #ссылка) и по ключевым словам
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.enabled}
                  aria-label="Включить авто-теги"
                  onClick={() => setEnabled(!settings.enabled)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    settings.enabled
                      ? 'bg-sky-500'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                      settings.enabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <form
                onSubmit={handleAddRule}
                className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90"
              >
                <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Новое правило
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label htmlFor="autotag-keyword-input" className="sr-only">
                      Ключевое слово
                    </label>
                    <input
                      id="autotag-keyword-input"
                      type="text"
                      value={keywordInput}
                      onChange={(event) => {
                        setKeywordInput(event.target.value);
                        if (ruleError) {
                          setRuleError(null);
                        }
                      }}
                      placeholder="Слово (напр. ремонт)"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label htmlFor="autotag-tag-input" className="sr-only">
                      Тег
                    </label>
                    <input
                      id="autotag-tag-input"
                      type="text"
                      value={tagInput}
                      onChange={(event) => {
                        setTagInput(event.target.value);
                        if (ruleError) {
                          setRuleError(null);
                        }
                      }}
                      placeholder="Тег (напр. стройка)"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    />
                  </div>
                </div>
                {ruleError ? (
                  <p className="text-xs text-rose-600 dark:text-rose-400">
                    {ruleError}
                  </p>
                ) : null}
                <button
                  type="submit"
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950"
                >
                  Добавить правило
                </button>
              </form>

              <div className="space-y-2">
                <p className="px-1 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                  Правила ({settings.rules.length})
                </p>
                {settings.rules.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Список правил пуст.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {settings.rules.map((rule) => (
                      <li
                        key={rule.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 bg-white px-3.5 py-2 dark:border-slate-800 dark:bg-slate-900/90"
                      >
                        <div className="min-w-0 text-sm">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {rule.keyword}
                          </span>
                          <span className="mx-1.5 text-slate-400">→</span>
                          <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-300">
                            #{rule.tag}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeRule(rule.id)}
                          aria-label={`Удалить правило ${rule.keyword}`}
                          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            className="h-4 w-4"
                            aria-hidden="true"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              d="M6 18 18 6M6 6l12 12"
                            />
                          </svg>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <footer className="shrink-0 border-t border-slate-200/80 bg-white px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] dark:border-slate-800 dark:bg-slate-900/90">
              <button
                type="button"
                onClick={resetDefaults}
                className="flex min-h-11 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-[0.98] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                Сбросить по умолчанию
              </button>
            </footer>
          </>
        ) : (
          <StorageBackupPanel
            storage={storage}
            isOnline={isOnline}
            autoTagRules={settings.rules}
            lastBackupAt={lastBackupAt}
            onBackupCompleted={onBackupCompleted}
            onRefreshStorage={refreshStorage}
          />
        )}
      </div>
    </div>
  );
}
