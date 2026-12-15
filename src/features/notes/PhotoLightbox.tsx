import { useEffect } from 'react';
import type { Note, NoteWithAttachment } from '../../types/note';
import { formatBytes } from '../../utils/diagnostics';
import { formatNoteDate } from '../../utils/formatDate';
import { useObjectUrl } from '../../utils/useObjectUrl';

interface PhotoLightboxProps {
  item: NoteWithAttachment | null;
  onClose: () => void;
  onEditCaption: (note: Note) => void;
}

export function PhotoLightbox({
  item,
  onClose,
  onEditCaption,
}: PhotoLightboxProps) {
  const fullUrl = useObjectUrl(item?.attachment?.blob);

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

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white"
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
          className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 active:scale-95"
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

        <button
          type="button"
          onClick={() => {
            onClose();
            onEditCaption(note);
          }}
          className="flex min-h-11 w-full items-center justify-center rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20 active:scale-[0.98]"
        >
          {note.content ? 'Редактировать подпись' : 'Добавить подпись'}
        </button>
      </footer>
    </div>
  );
}
