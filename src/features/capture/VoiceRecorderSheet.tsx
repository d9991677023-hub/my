import { useEffect, useState } from 'react';
import { formatDuration } from '../../utils/audioRecorder';
import type { VoiceRecorderController } from './useVoiceRecorder';

interface VoiceRecorderSheetProps {
  recorder: VoiceRecorderController;
}

export function VoiceRecorderSheet({ recorder }: VoiceRecorderSheetProps) {
  const { status, elapsedSec, errorMessage, cancelRecording, saveRecording } =
    recorder;
  const [caption, setCaption] = useState('');

  useEffect(() => {
    if (status === 'idle') {
      setCaption('');
    }
  }, [status]);

  if (status === 'idle') {
    return null;
  }

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-recorder-title"
    >
      <div className="animate-sheet-up flex w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900">
        <header className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <h2
            id="voice-recorder-title"
            className="text-base font-bold text-slate-900 dark:text-slate-50"
          >
            Голосовая заметка
          </h2>
          {status === 'recording' ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
              <span
                className="h-2 w-2 animate-pulse rounded-full bg-rose-500"
                aria-hidden="true"
              />
              Идёт запись
            </span>
          ) : null}
        </header>

        <div className="space-y-4 p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          {status === 'error' ? (
            <>
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                {errorMessage ?? 'Не удалось выполнить запись с микрофона.'}
              </div>
              <button
                type="button"
                onClick={cancelRecording}
                className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white dark:bg-sky-500 dark:text-slate-950"
              >
                Закрыть
              </button>
            </>
          ) : status === 'requesting' ? (
            <>
              <div className="flex flex-col items-center justify-center py-6 text-center">
                <span
                  className="mb-3 h-4 w-4 animate-ping rounded-full bg-sky-500"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                  Запрос доступа к микрофону…
                </p>
              </div>
              <button
                type="button"
                onClick={cancelRecording}
                className="flex min-h-12 w-full items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Отмена
              </button>
            </>
          ) : (
            <>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-slate-100/80 py-5 dark:bg-slate-950/60">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 animate-pulse rounded-full bg-rose-500"
                    aria-hidden="true"
                  />
                  <span
                    aria-live="off"
                    className="font-mono text-3xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-slate-50"
                  >
                    {formatDuration(elapsedSec)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {status === 'saving'
                    ? 'Сохраняем аудио в локальную базу…'
                    : 'Говорите в микрофон'}
                </p>
              </div>

              <div>
                <label
                  htmlFor="voice-caption-textarea"
                  className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  Текстовая пометка (необязательно)
                </label>
                <textarea
                  id="voice-caption-textarea"
                  rows={2}
                  value={caption}
                  disabled={status === 'saving'}
                  onChange={(event) => setCaption(event.target.value)}
                  placeholder="Короткая пометка к записи…"
                  className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none disabled:opacity-60 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={status === 'saving'}
                  onClick={cancelRecording}
                  className="flex min-h-12 items-center justify-center rounded-2xl border border-slate-200 bg-white px-4 py-3 text-base font-semibold text-slate-700 transition active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  disabled={status === 'saving'}
                  onClick={() => void saveRecording(caption)}
                  className="flex min-h-12 items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white shadow-xs transition active:scale-[0.98] disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950"
                >
                  {status === 'saving' ? 'Сохранение…' : 'Сохранить'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
