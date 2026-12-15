import { useEffect, useRef, useState } from 'react';
import type { Note, NoteWithAttachment } from '../../types/note';
import { formatDuration } from '../../utils/audioRecorder';
import { formatBytes } from '../../utils/diagnostics';
import { formatNoteDate } from '../../utils/formatDate';
import { useObjectUrl } from '../../utils/useObjectUrl';

interface NoteCardProps {
  item: NoteWithAttachment;
  selectedTags: string[];
  onOpenNote: (note: Note) => void;
  onOpenPhoto: (item: NoteWithAttachment) => void;
  onTogglePin: (note: Note) => void;
  onSelectTag: (tag: string) => void;
  onCopyMarkdown: (item: NoteWithAttachment) => void;
  onShareNote: (item: NoteWithAttachment) => void;
  onDelete: (id: string) => void;
}

export function NoteCard({
  item,
  selectedTags,
  onOpenNote,
  onOpenPhoto,
  onTogglePin,
  onSelectTag,
  onCopyMarkdown,
  onShareNote,
  onDelete,
}: NoteCardProps) {
  const { note, attachment } = item;
  const [menuOpen, setMenuOpen] = useState(false);
  const [thumbLoaded, setThumbLoaded] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const thumbnailUrl = useObjectUrl(
    note.type === 'photo'
      ? (attachment?.thumbnailBlob ?? attachment?.blob ?? null)
      : null,
  );
  const audioUrl = useObjectUrl(
    note.type === 'voice' ? (attachment?.blob ?? null) : null,
  );

  useEffect(() => {
    setThumbLoaded(false);
  }, [thumbnailUrl]);

  useEffect(() => {
    if (!menuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const selectedTagSet = new Set(selectedTags);

  const cardSurfaceClass = note.pinned
    ? 'border-amber-300/90 bg-amber-50/40 hover:border-amber-400 dark:border-amber-500/40 dark:bg-amber-950/20 dark:hover:border-amber-400/60'
    : 'border-slate-200/90 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-slate-700';

  const renderTags = () => {
    if (note.tags.length === 0) {
      return null;
    }

    return (
      <div className="mt-2 flex flex-wrap gap-1.5">
        {note.tags.map((tag) => {
          const isSelected = selectedTagSet.has(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(tag)}
              aria-pressed={isSelected}
              className={`min-h-7 rounded-full px-2.5 py-0.5 text-xs font-medium transition active:scale-[0.98] ${
                isSelected
                  ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              #{tag}
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <article
      className={`flex items-stretch gap-2 rounded-2xl border p-3.5 shadow-xs transition ${cardSurfaceClass}`}
    >
      {note.type === 'photo' ? (
        <div className="min-w-0 flex-1">
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => onOpenPhoto(item)}
              aria-label="Открыть фото"
              className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 transition active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 dark:border-slate-700 dark:bg-slate-800"
            >
              {!thumbLoaded ? (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 animate-pulse bg-slate-200/80 dark:bg-slate-700/70"
                />
              ) : null}
              {thumbnailUrl ? (
                <img
                  src={thumbnailUrl}
                  alt={note.content ? note.content : 'Миниатюра фото-скана'}
                  onLoad={() => setThumbLoaded(true)}
                  onError={() => setThumbLoaded(true)}
                  className={`relative h-full w-full object-cover transition-opacity duration-200 ${
                    thumbLoaded ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              ) : null}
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
          {renderTags()}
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
              className="mt-2.5 h-10 w-full rounded-xl"
            />
          ) : null}

          {renderTags()}
        </div>
      ) : (
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={() => onOpenNote(note)}
            className="w-full rounded-xl text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
          >
            <div className="flex items-center gap-2">
              <time
                dateTime={new Date(note.createdAt).toISOString()}
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                {formatNoteDate(note.createdAt)}
              </time>
            </div>
            <p className="mt-1.5 line-clamp-3 text-[15px] leading-snug break-words whitespace-pre-wrap text-slate-900 dark:text-slate-100">
              {note.content}
            </p>
          </button>
          {renderTags()}
        </div>
      )}

      <div className="flex shrink-0 flex-col items-center gap-1 self-start">
        <button
          type="button"
          onClick={() => onTogglePin(note)}
          aria-pressed={note.pinned}
          aria-label={note.pinned ? 'Открепить заметку' : 'Закрепить заметку'}
          className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-[0.98] ${
            note.pinned
              ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
              : 'text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            fill={note.pinned ? 'currentColor' : 'none'}
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-4.5 w-4.5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M16.5 3.75V6l1.5 2.25v1.5h-4.5v6.75L12 19.5l-1.5-3V9.75H6v-1.5L7.5 6V3.75h9Z"
            />
          </svg>
        </button>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            aria-label="Экспорт заметки"
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 active:scale-[0.98] dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.8}
              className="h-4.5 w-4.5"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 8.25H7.5a2.25 2.25 0 0 0-2.25 2.25v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25H15m0-3-3-3m0 0-3 3m3-3V15"
              />
            </svg>
          </button>

          {menuOpen ? (
            <div
              role="menu"
              aria-label="Действия экспорта заметки"
              className="animate-fade-in absolute right-0 bottom-[calc(100%+0.375rem)] z-20 flex w-48 flex-col gap-1 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onCopyMarkdown(item);
                }}
                className="flex min-h-11 items-center rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Копировать Markdown
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onShareNote(item);
                }}
                className="flex min-h-11 items-center rounded-xl px-3 py-1.5 text-left text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                Поделиться
              </button>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onDelete(note.id)}
          aria-label="Удалить заметку"
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 active:scale-[0.98] dark:text-slate-500 dark:hover:bg-rose-950/50 dark:hover:text-rose-400"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-4.5 w-4.5"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
            />
          </svg>
        </button>
      </div>
    </article>
  );
}
