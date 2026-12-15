import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './database';
import {
  cleanupOrphanedAttachments,
  createNote,
  createPhotoNote,
  createVoiceNote,
  deleteNote,
  getActiveNotes,
  getActiveNotesWithAttachments,
  purgeNoteAttachments,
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

  it('creates photo and voice notes with attachments, preserves attachments on Undo, and purges permanently', async () => {
    const photoBlob = new Blob(['photo-bytes'], { type: 'image/jpeg' });
    const thumbBlob = new Blob(['thumb-bytes'], { type: 'image/jpeg' });
    const voiceBlob = new Blob(['voice-bytes'], { type: 'audio/mp4' });

    const photoEntry = await createPhotoNote({
      content: 'Чек из аптеки',
      blob: photoBlob,
      thumbnailBlob: thumbBlob,
      createdAt: 5000,
    });
    const voiceEntry = await createVoiceNote({
      content: 'Напоминание',
      blob: voiceBlob,
      mimeType: 'audio/mp4',
      durationSec: 12,
      createdAt: 6000,
    });

    const loaded = await getActiveNotesWithAttachments();
    expect(loaded).toHaveLength(2);
    expect(loaded[0].note.type).toBe('voice');
    expect(loaded[0].attachment?.durationSec).toBe(12);
    expect(loaded[0].attachment?.mimeType).toBe('audio/mp4');
    expect(loaded[1].note.type).toBe('photo');
    expect(loaded[1].attachment?.thumbnailBlob).not.toBeNull();

    // Delete keeps attachment for Undo
    const deletedPhoto = await deleteNote(photoEntry.note.id);
    expect(deletedPhoto).toBeDefined();
    expect(
      await db.attachments.where('noteId').equals(photoEntry.note.id).count(),
    ).toBe(1);

    // Restore via Undo restores note with its attachment intact
    await restoreNote(deletedPhoto!);
    const afterUndo = await getActiveNotesWithAttachments();
    expect(afterUndo).toHaveLength(2);
    expect(afterUndo[1].attachment?.id).toBe(photoEntry.attachment?.id);

    // Final purge removes attachments permanently
    await deleteNote(photoEntry.note.id);
    const purgedCount = await purgeNoteAttachments(photoEntry.note.id);
    expect(purgedCount).toBe(1);
    expect(
      await db.attachments.where('noteId').equals(photoEntry.note.id).count(),
    ).toBe(0);

    // Orphan cleanup removes attachments whose notes no longer exist, keeping active ones
    await deleteNote(voiceEntry.note.id);
    const cleaned = await cleanupOrphanedAttachments();
    expect(cleaned).toBe(1);
    expect(await db.attachments.count()).toBe(0);
  });
});
