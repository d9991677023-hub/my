interface CaptureBarProps {
  onCreateTextNote: () => void;
}

export function CaptureBar({ onCreateTextNote }: CaptureBarProps) {
  return (
    <nav
      aria-label="Быстрый ввод"
      className="shrink-0 border-t border-slate-200/90 bg-white/95 px-3 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95"
    >
      <div className="mx-auto grid max-w-md grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={onCreateTextNote}
          className="flex min-h-[60px] flex-col items-center justify-center gap-1 rounded-2xl bg-slate-900 px-3 py-2 text-white shadow-sm transition active:scale-[0.97] dark:bg-sky-500 dark:text-slate-950"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m16.862 4.487 1.687-1.688a1.875 1.875 0 1 1 2.652 2.652L10.582 16.07a4.5 4.5 0 0 1-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 0 1 1.13-1.897l8.932-8.931Zm0 0L19.5 7.125"
            />
          </svg>
          <span className="text-sm font-semibold">Текст</span>
        </button>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="relative flex min-h-[60px] cursor-not-allowed flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-slate-100/80 px-2 py-2 text-slate-400 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-500"
        >
          <span className="absolute top-1.5 right-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            Скоро
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6.827 6.175A2.31 2.31 0 0 1 5.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 0 0 2.25 2.25h15A2.25 2.25 0 0 0 21.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 0 0-1.134-.175 2.31 2.31 0 0 1-1.64-1.055l-.822-1.316a2.192 2.192 0 0 0-1.736-1.039 48.774 48.774 0 0 0-5.232 0 2.192 2.192 0 0 0-1.736 1.039l-.821 1.316Z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.5 12.75a4.5 4.5 0 1 1-9 0 4.5 4.5 0 0 1 9 0ZM18.75 10.5h.008v.008h-.008V10.5Z"
            />
          </svg>
          <span className="text-xs font-semibold">Скан/Фото</span>
        </button>

        <button
          type="button"
          disabled
          aria-disabled="true"
          className="relative flex min-h-[60px] cursor-not-allowed flex-col items-center justify-center gap-1 rounded-2xl border border-slate-200 bg-slate-100/80 px-2 py-2 text-slate-400 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-500"
        >
          <span className="absolute top-1.5 right-1.5 rounded-full bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-700 dark:text-slate-300">
            Скоро
          </span>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-5 w-5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 18.75a6 6 0 0 0 6-6v-1.5m-6 7.5a6 6 0 0 1-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 0 1-3-3V4.5a3 3 0 1 1 6 0v8.25a3 3 0 0 1-3 3Z"
            />
          </svg>
          <span className="text-xs font-semibold">Голос</span>
        </button>
      </div>
    </nav>
  );
}
