interface UndoToastProps {
  visible: boolean;
  message: string;
  onUndo: () => void;
}

export function UndoToast({ visible, message, onUndo }: UndoToastProps) {
  if (!visible) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+5rem)] z-30 flex justify-center px-4"
    >
      <div className="animate-sheet-up pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl bg-slate-900 px-4 py-2.5 text-white shadow-lg ring-1 ring-white/10 dark:bg-slate-800">
        <span className="text-sm font-medium">{message}</span>
        <button
          type="button"
          onClick={onUndo}
          className="min-h-11 shrink-0 rounded-xl px-3 py-1.5 text-sm font-semibold text-sky-400 transition hover:bg-white/10 active:scale-[0.98]"
        >
          Отменить
        </button>
      </div>
    </div>
  );
}
