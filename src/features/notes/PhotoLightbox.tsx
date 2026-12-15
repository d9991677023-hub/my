import { useEffect, useState } from 'react';
import type { Note, NoteWithAttachment } from '../../types/note';
import { formatBytes } from '../../utils/diagnostics';
import { formatNoteDate } from '../../utils/formatDate';
import { useObjectUrl } from '../../utils/useObjectUrl';
import type { NoteOcrController } from '../ocr/useNoteOcr';

interface PhotoLightboxProps {
  item: NoteWithAttachment | null;
  ocrController: NoteOcrController;
  onClose: () => void;
  onEditCaption: (note: Note) => void;
  onNotify: (message: string) => void;
}

export function PhotoLightbox({
  item,
  ocrController,
  onClose,
  onEditCaption,
  onNotify,
}: PhotoLightboxProps) {
  const fullUrl = useObjectUrl(item?.attachment?.blob);
  const [ocrError, setOcrError] = useState<string | null>(null);

  useEffect(() => {
    setOcrError(null);
  }, [item?.note.id]);

  useEffect(() => {
    if (!item) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item, onClose]);

  if (!item) {
    return null;
  }

  const { note, attachment } = item;
  const isCurrentOcrRunning = ocrController.activeNoteId === note.id;

  const handleRunOcr = async () => {
    if (!attachment || ocrController.isRunning) {
      return;
    }
    setOcrError(null);
    const result = await ocrController.recognizeNote(note.id, attachment.blob);
    if (result.status === 'updated') {
      onNotify('Текст распознан');
    } else if (result.status === 'empty') {
      onNotify('Текст на изображении не найден');
    } else if (result.status === 'error') {
      setOcrError(
        result.errorMessage ?? 'Не удалось распознать текст на изображении.',
      );
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Просмотр фото"
    >
      <header className="flex shrink-0 items-center justify-between gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-white">
            {formatNoteDate(note.createdAt)}
          </p>
          {attachment ? (
            <p className="text-xs text-slate-400">
              {formatBytes(attachment.size)}
            </p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть просмотр фото"
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-[0.98]"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </header>

      <div
        className="flex min-h-0 flex-1 items-center justify-center p-2"
        onClick={onClose}
      >
        {fullUrl ? (
          <img
            src={fullUrl}
            alt={note.content ? note.content : 'Полноэкранный фото-скан'}
            onClick={(event) => event.stopPropagation()}
            className="max-h-full max-w-full rounded-lg object-contain"
          />
        ) : (
          <p className="text-sm text-slate-400">Загрузка изображения…</p>
        )}
      </div>

      <footer className="shrink-0 space-y-3 border-t border-white/10 bg-slate-950/90 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
        {note.content ? (
          <p className="max-h-28 overflow-y-auto text-sm leading-relaxed break-words whitespace-pre-wrap text-slate-100">
            {note.content}
          </p>
        ) : null}

        {ocrError ? (
          <p
            role="alert"
            className="rounded-xl bg-rose-500/20 px-3 py-2 text-xs leading-relaxed text-rose-200"
          >
            {ocrError}
          </p>
        ) : null}

        {isCurrentOcrRunning && ocrController.progress ? (
          <div className="space-y-1.5 rounded-2xl bg-white/10 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-100">
                {ocrController.progress.status} {ocrController.progress.percent}%
              </span>
              <button
                type="button"
                onClick={ocrController.cancelOcr}
                className="min-h-11 shrink-0 rounded-xl px-3 text-xs font-semibold text-rose-300 transition hover:bg-white/10"
              >
                Отмена
              </button>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full bg-sky-400 transition-all"
                style={{ width: `${Math.max(4, ocrController.progress.percent)}%` }}
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!attachment || ocrController.isRunning}
              onClick={() => void handleRunOcr()}
              className="flex min-h-11 items-center justify-center rounded-2xl bg-sky-500/25 px-3 py-2.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/35 active:scale-[0.98] disabled:opacity-45 sm:text-sm"
            >
              Распознать текст
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEditCaption(note);
              }}
              className="flex min-h-11 items-center justify-center rounded-2xl bg-white/15 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-[0.98] sm:text-sm"
            >
              {note.content ? 'Редактировать подпись' : 'Добавить подпись'}
            </button>
          </div>
        )}
      </footer>
    </div>
  );
}
