import type { Note, NoteWithAttachment } from '../../types/note';
import { formatDuration } from '../../utils/audioRecorder';
import { formatBytes } from '../../utils/diagnostics';
import { formatNoteDate } from '../../utils/formatDate';
import { useObjectUrl } from '../../utils/useObjectUrl';

interface NoteCardProps {
  item: NoteWithAttachment;
  onOpenNote: (note: Note) => void;
  onOpenPhoto: (item: NoteWithAttachment) => void;
  onDelete: (id: string) => void;
}

export function NoteCard({
  item,
  onOpenNote,
  onOpenPhoto,
  onDelete,
}: NoteCardProps) {
  const { note, attachment } = item;

  const thumbnailUrl = useObjectUrl(
    note.type === 'photo'
      ? (attachment?.thumbnailBlob ?? attachment?.blob ?? null)
      : null,
  );
  const audioUrl = useObjectUrl(
    note.type === 'voice' ? (attachment?.blob ?? null) : null,
  );

  return (
    <article className="flex items-stretch gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700">
      {note.type === 'photo' ? (
        <div className="flex min-w-0 flex-1 gap-3">
          <button
            type="button"
            onClick={() => onOpenPhoto(item)}
            aria-label="Открыть фото"
            className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800"
          >
            {thumbnailUrl ? (
              <img
                src={thumbnailUrl}
                alt={note.content ? note.content : 'Миниатюра фото-скана'}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-xs text-slate-400">
                Фото
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onOpenNote(note)}
            className="min-w-0 flex-1 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <time
                dateTime={new Date(note.createdAt).toISOString()}
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {formatNoteDate(note.createdAt)}
              </time>
              {attachment ? (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {formatBytes(attachment.size)}
                </span>
              ) : null}
              {note.pinned ? (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Закреплено
                </span>
              ) : null}
            </div>

            {note.content ? (
              <p className="mt-1.5 line-clamp-3 text-[15px] leading-snug break-words whitespace-pre-wrap text-slate-900 dark:text-slate-100">
                {note.content}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-slate-400 dark:text-slate-500">
                Добавить подпись…
              </p>
            )}
          </button>
        </div>
      ) : note.type === 'voice' ? (
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenNote(note)}
            className="w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex flex-wrap items-center gap-1.5">
              <time
                dateTime={new Date(note.createdAt).toISOString()}
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {formatNoteDate(note.createdAt)}
              </time>
              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-[11px] font-semibold text-sky-700 tabular-nums dark:text-sky-300">
                Голос · {formatDuration(attachment?.durationSec ?? 0)}
              </span>
              {note.pinned ? (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                  Закреплено
                </span>
              ) : null}
            </div>

            {note.content ? (
              <p className="mt-1.5 line-clamp-3 text-[15px] leading-snug break-words whitespace-pre-wrap text-slate-900 dark:text-slate-100">
                {note.content}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-slate-400 dark:text-slate-500">
                Добавить текстовую пометку…
              </p>
            )}
          </button>

          {audioUrl ? (
            <audio
              controls
              playsInline
              preload="metadata"
              src={audioUrl}
              aria-label="Воспроизведение голосовой заметки"
              onClick={(event) => event.stopPropagation()}
              className="mt-2.5 h-10 w-full"
            />
          ) : null}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onOpenNote(note)}
          className="min-w-0 flex-1 rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
        >
          <div className="flex items-center gap-2">
            <time
              dateTime={new Date(note.createdAt).toISOString()}
              className="text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              {formatNoteDate(note.createdAt)}
            </time>
            {note.pinned ? (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                Закреплено
              </span>
            ) : null}
          </div>
          <p className="mt-1.5 line-clamp-3 text-[15px] leading-snug break-words whitespace-pre-wrap text-slate-900 dark:text-slate-100">
            {note.content}
          </p>
        </button>
      )}

      <button
        type="button"
        onClick={() => onDelete(note.id)}
        aria-label="Удалить заметку"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-start rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 active:scale-95 dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
      >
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
            d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
          />
        </svg>
      </button>
    </article>
  );
}
