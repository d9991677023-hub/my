interface UpdateBannerProps {
  visible: boolean;
  onApply: () => void;
  onDismiss: () => void;
}

export function UpdateBanner({
  visible,
  onApply,
  onDismiss,
}: UpdateBannerProps) {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+5.25rem)] z-30 flex justify-center px-3"
    >
      <div className="animate-sheet-up pointer-events-auto flex w-full max-w-md items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-white/95 px-3.5 py-2 text-slate-900 shadow-lg backdrop-blur-xs dark:border-sky-800/70 dark:bg-slate-900/95 dark:text-slate-100">
        <span className="text-xs font-semibold sm:text-sm">
          Доступна новая версия
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onApply}
            className="min-h-11 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950"
          >
            Обновить
          </button>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Скрыть уведомление об обновлении"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-[0.98] dark:hover:bg-slate-800 dark:hover:text-slate-200"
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
        </div>
      </div>
    </div>
  );
}
