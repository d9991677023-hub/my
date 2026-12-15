import type { Note, NoteType, NoteWithAttachment } from '../types/note';

export type TypeFilter = 'all' | NoteType;

export interface NotesFilterOptions {
  searchQuery: string;
  typeFilter: TypeFilter;
  selectedTags: string[];
}

export interface TagFrequency {
  tag: string;
  count: number;
}

export function compareNotesByPinnedAndDate(a: Note, b: Note): number {
  return Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt;
}

export function matchesNoteFilters(
  note: Note,
  options: NotesFilterOptions,
): boolean {
  if (note.archived) {
    return false;
  }

  if (options.typeFilter !== 'all' && note.type !== options.typeFilter) {
    return false;
  }

  if (options.selectedTags.length > 0) {
    const noteTags = new Set(note.tags);
    for (const requiredTag of options.selectedTags) {
      if (!noteTags.has(requiredTag)) {
        return false;
      }
    }
  }

  const normalizedQuery = options.searchQuery.trim().toLowerCase();
  if (!normalizedQuery) {
    return true;
  }

  if (note.content.toLowerCase().includes(normalizedQuery)) {
    return true;
  }

  const queryWithoutHash = normalizedQuery.startsWith('#')
    ? normalizedQuery.slice(1)
    : normalizedQuery;

  if (!queryWithoutHash) {
    return note.tags.length > 0;
  }

  return note.tags.some((tag) => tag.toLowerCase().includes(queryWithoutHash));
}

export function filterNotes(
  notes: Note[],
  options: NotesFilterOptions,
): Note[] {
  return notes
    .filter((note) => matchesNoteFilters(note, options))
    .sort(compareNotesByPinnedAndDate);
}

export function filterNoteItems(
  items: NoteWithAttachment[],
  options: NotesFilterOptions,
): NoteWithAttachment[] {
  return items
    .filter((item) => matchesNoteFilters(item.note, options))
    .sort((a, b) => compareNotesByPinnedAndDate(a.note, b.note));
}

export function collectTagsByFrequency(notes: Note[]): TagFrequency[] {
  const counts = new Map<string, number>();

  for (const note of notes) {
    if (note.archived) {
      continue;
    }
    for (const tag of note.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort(
      (a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'ru'),
    );
}
