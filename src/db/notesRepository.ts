import type { CreateNoteInput, Note, UpdateNotePatch } from '../types/note';
import { db, type PocketScannerDB } from './database';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });
}

export async function createNote(
  input: CreateNoteInput,
  database: PocketScannerDB = db,
): Promise<Note> {
  const now = input.createdAt ?? Date.now();
  const note: Note = {
    id: input.id ?? generateId(),
    type: input.type ?? 'text',
    content: input.content,
    tags: input.tags ? [...input.tags] : [],
    pinned: input.pinned ?? false,
    createdAt: now,
    updatedAt: input.updatedAt ?? now,
    archived: input.archived ?? false,
  };

  await database.notes.add(note);
  return note;
}

export async function updateNote(
  id: string,
  patch: UpdateNotePatch,
  database: PocketScannerDB = db,
): Promise<Note | undefined> {
  return database.transaction('rw', database.notes, async () => {
    const existing = await database.notes.get(id);
    if (!existing) {
      return undefined;
    }

    const updated: Note = {
      ...existing,
      ...patch,
      id: existing.id,
      createdAt: existing.createdAt,
      tags: patch.tags ? [...patch.tags] : existing.tags,
      updatedAt: patch.updatedAt ?? Date.now(),
    };

    await database.notes.put(updated);
    return updated;
  });
}

export async function deleteNote(
  id: string,
  database: PocketScannerDB = db,
): Promise<Note | undefined> {
  return database.transaction('rw', database.notes, async () => {
    const existing = await database.notes.get(id);
    if (!existing) {
      return undefined;
    }

    await database.notes.delete(id);
    return existing;
  });
}

export async function restoreNote(
  note: Note,
  database: PocketScannerDB = db,
): Promise<Note> {
  const snapshot: Note = {
    ...note,
    tags: [...note.tags],
  };
  await database.notes.put(snapshot);
  return snapshot;
}

export async function getActiveNotes(
  searchQuery?: string,
  database: PocketScannerDB = db,
): Promise<Note[]> {
  const normalizedQuery = searchQuery?.trim().toLowerCase() ?? '';

  const notes = await database.notes
    .orderBy('createdAt')
    .reverse()
    .filter((note) => {
      if (note.archived) {
        return false;
      }
      if (!normalizedQuery) {
        return true;
      }
      return (
        note.content.toLowerCase().includes(normalizedQuery) ||
        note.tags.some((tag) => tag.toLowerCase().includes(normalizedQuery))
      );
    })
    .toArray();

  return notes.sort(
    (a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt,
  );
}
