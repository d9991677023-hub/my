import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './database';
import {
  createNote,
  deleteNote,
  getActiveNotes,
  restoreNote,
  updateNote,
} from './notesRepository';

describe('notesRepository', () => {
  beforeEach(async () => {
    await db.notes.clear();
    await db.attachments.clear();
  });

  it('creates a note with default fields and UUID', async () => {
    const note = await createNote({ content: 'Купить молоко' });

    expect(note.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
    expect(note.type).toBe('text');
    expect(note.content).toBe('Купить молоко');
    expect(note.tags).toEqual([]);
    expect(note.pinned).toBe(false);
    expect(note.archived).toBe(false);
    expect(note.createdAt).toBeTypeOf('number');
    expect(note.updatedAt).toBe(note.createdAt);

    const stored = await db.notes.get(note.id);
    expect(stored).toEqual(note);
  });

  it('updates note content and updatedAt while preserving id and createdAt', async () => {
    const created = await createNote({
      content: 'Черновик',
      createdAt: 1000,
      updatedAt: 1000,
    });

    const updated = await updateNote(created.id, {
      content: 'Обновленный текст',
      tags: ['работа'],
      pinned: true,
      updatedAt: 2500,
    });

    expect(updated).toEqual({
      ...created,
      content: 'Обновленный текст',
      tags: ['работа'],
      pinned: true,
      updatedAt: 2500,
    });

    const missing = await updateNote('non-existent-id', { content: 'Нет' });
    expect(missing).toBeUndefined();
  });

  it('sorts active notes newest first with pinned on top, excludes archived, and filters by query', async () => {
    const oldest = await createNote({
      content: 'Старая заметка про проект',
      createdAt: 1000,
      updatedAt: 1000,
    });
    const middle = await createNote({
      content: 'Средняя заметка про покупки',
      createdAt: 2000,
      updatedAt: 2000,
    });
    const newest = await createNote({
      content: 'Свежая заметка без тегов',
      createdAt: 3000,
      updatedAt: 3000,
    });
    const pinnedOld = await createNote({
      content: 'Важная закрепленная',
      pinned: true,
      createdAt: 500,
      updatedAt: 500,
    });
    await createNote({
      content: 'Архивная запись про проект',
      archived: true,
      createdAt: 4000,
      updatedAt: 4000,
    });

    const allActive = await getActiveNotes();
    expect(allActive.map((n) => n.id)).toEqual([
      pinnedOld.id,
      newest.id,
      middle.id,
      oldest.id,
    ]);

    const filtered = await getActiveNotes('ПРОЕКТ');
    expect(filtered.map((n) => n.id)).toEqual([oldest.id]);
  });

  it('deletes a note and restores it with all original fields and sort order', async () => {
    const first = await createNote({
      content: 'Первая',
      createdAt: 1000,
      updatedAt: 1000,
    });
    const second = await createNote({
      content: 'Вторая',
      tags: ['важно'],
      createdAt: 2000,
      updatedAt: 2200,
    });
    const third = await createNote({
      content: 'Третья',
      createdAt: 3000,
      updatedAt: 3000,
    });

    const deletedSnapshot = await deleteNote(second.id);
    expect(deletedSnapshot).toEqual(second);
    expect(await db.notes.get(second.id)).toBeUndefined();
    expect((await getActiveNotes()).map((n) => n.id)).toEqual([
      third.id,
      first.id,
    ]);

    await restoreNote(deletedSnapshot!);
    const restored = await db.notes.get(second.id);
    expect(restored).toEqual(second);
    expect((await getActiveNotes()).map((n) => n.id)).toEqual([
      third.id,
      second.id,
      first.id,
    ]);

    expect(await deleteNote('missing-id')).toBeUndefined();
  });
});
