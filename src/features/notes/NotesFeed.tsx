import type { Note, NoteWithAttachment } from '../../types/note';
import { NoteCard } from './NoteCard';

interface NotesFeedProps {
  items: NoteWithAttachment[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  selectedTags: string[];
  onResetFilters: () => void;
  onOpenNote: (note: Note) => void;
  onOpenPhoto: (item: NoteWithAttachment) => void;
  onTogglePin: (note: Note) => void;
  onSelectTag: (tag: string) => void;
  onCopyMarkdown: (item: NoteWithAttachment) => void;
  onShareNote: (item: NoteWithAttachment) => void;
  onDeleteNote: (id: string) => void;
}

export function NotesFeed({
  items,
  isLoading,
  hasActiveFilters,
  selectedTags,
  onResetFilters,
  onOpenNote,
  onOpenPhoto,
  onTogglePin,
  onSelectTag,
  onCopyMarkdown,
  onShareNote,
  onDeleteNote,
}: NotesFeedProps) {
  if (isLoading) {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Загрузка заметок">
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        <div className="h-24 animate-pulse rounded-2xl bg-slate-200/60 dark:bg-slate-800/60" />
        <div className="h-20 animate-pulse rounded-2xl bg-slate-200/50 dark:bg-slate-800/50" />
      </div>
    );
  }

  if (items.length === 0 && hasActiveFilters) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300/90 bg-white/60 px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <p className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Ничего не найдено
        </p>
        <p className="mt-1.5 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          По текущему запросу и фильтрам заметок не обнаружено.
        </p>
        <button
          type="button"
          onClick={onResetFilters}
          className="mt-4 min-h-11 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition active:scale-95 dark:bg-sky-500 dark:text-slate-950"
        >
          Сбросить фильтры
        </button>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center rounded-3xl border border-dashed border-slate-300/90 bg-white/60 px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            className="h-6 w-6"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M19.5 14.25v-2.625a3.375 3.375 0 0 0-3.375-3.375h-1.5A1.125 1.125 0 0 1 13.5 7.125v-1.5a3.375 3.375 0 0 0-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 0 0-9-9Z"
            />
          </svg>
        </div>
        <p className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
          Пока нет заметок
        </p>
        <p className="mt-1.5 max-w-xs text-sm text-slate-500 dark:text-slate-400">
          Нажмите «Текст», «Скан/Фото» или «Голос» внизу экрана, чтобы сохранить первую заметку.
        </p>
      </div>
    );
  }

  const pinnedItems = items.filter((item) => item.note.pinned);
  const regularItems = items.filter((item) => !item.note.pinned);

  return (
    <div className="space-y-2.5">
      {pinnedItems.length > 0 ? (
        <div className="space-y-2.5">
          <p className="flex items-center gap-1.5 px-1 text-xs font-semibold tracking-wide text-amber-700 uppercase dark:text-amber-300">
            <svg
              viewBox="0 0 24 24"
              fill="currentColor"
              className="h-3.5 w-3.5"
              aria-hidden="true"
            >
              <path d="M16.5 3.75V6l1.5 2.25v1.5h-4.5v6.75L12 19.5l-1.5-3V9.75H6v-1.5L7.5 6V3.75h9Z" />
            </svg>
            Закреплено
          </p>
          {pinnedItems.map((item) => (
            <NoteCard
              key={item.note.id}
              item={item}
              selectedTags={selectedTags}
              onOpenNote={onOpenNote}
              onOpenPhoto={onOpenPhoto}
              onTogglePin={onTogglePin}
              onSelectTag={onSelectTag}
              onCopyMarkdown={onCopyMarkdown}
              onShareNote={onShareNote}
              onDelete={onDeleteNote}
            />
          ))}
        </div>
      ) : null}

      {pinnedItems.length > 0 && regularItems.length > 0 ? (
        <div
          role="separator"
          className="my-1 border-t border-slate-200/80 dark:border-slate-800"
        />
      ) : null}

      {regularItems.map((item) => (
        <NoteCard
          key={item.note.id}
          item={item}
          selectedTags={selectedTags}
          onOpenNote={onOpenNote}
          onOpenPhoto={onOpenPhoto}
          onTogglePin={onTogglePin}
          onSelectTag={onSelectTag}
          onCopyMarkdown={onCopyMarkdown}
          onShareNote={onShareNote}
          onDelete={onDeleteNote}
        />
      ))}
    </div>
  );
}
