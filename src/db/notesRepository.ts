import type {
  Attachment,
  CreateNoteInput,
  CreatePhotoNoteInput,
  CreateVoiceNoteInput,
  Note,
  NoteWithAttachment,
  UpdateNotePatch,
} from '../types/note';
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
    dismissedTags: input.dismissedTags ? [...input.dismissedTags] : undefined,
    pinned: input.pinned ?? false,
    createdAt: now,
    updatedAt: input.updatedAt ?? now,
    archived: input.archived ?? false,
  };

  await database.notes.add(note);
  return note;
}

export async function createPhotoNote(
  input: CreatePhotoNoteInput,
  database: PocketScannerDB = db,
): Promise<NoteWithAttachment> {
  const now = input.createdAt ?? Date.now();
  const note: Note = {
    id: generateId(),
    type: 'photo',
    content: input.content ?? '',
    tags: input.tags ? [...input.tags] : [],
    dismissedTags: input.dismissedTags ? [...input.dismissedTags] : undefined,
    pinned: input.pinned ?? false,
    createdAt: now,
    updatedAt: now,
    archived: false,
  };

  const attachment: Attachment = {
    id: generateId(),
    noteId: note.id,
    mimeType: input.mimeType ?? 'image/jpeg',
    blob: input.blob,
    thumbnailBlob: input.thumbnailBlob,
    size: input.size ?? input.blob.size,
    createdAt: now,
  };

  await database.transaction(
    'rw',
    database.notes,
    database.attachments,
    async () => {
      await database.notes.add(note);
      await database.attachments.add(attachment);
    },
  );

  return { note, attachment };
}

export async function createVoiceNote(
  input: CreateVoiceNoteInput,
  database: PocketScannerDB = db,
): Promise<NoteWithAttachment> {
  const now = input.createdAt ?? Date.now();
  const note: Note = {
    id: generateId(),
    type: 'voice',
    content: input.content ?? '',
    tags: input.tags ? [...input.tags] : [],
    dismissedTags: input.dismissedTags ? [...input.dismissedTags] : undefined,
    pinned: input.pinned ?? false,
    createdAt: now,
    updatedAt: now,
    archived: false,
  };

  const attachment: Attachment = {
    id: generateId(),
    noteId: note.id,
    mimeType: input.mimeType,
    blob: input.blob,
    thumbnailBlob: null,
    size: input.size ?? input.blob.size,
    durationSec: input.durationSec,
    createdAt: now,
  };

  await database.transaction(
    'rw',
    database.notes,
    database.attachments,
    async () => {
      await database.notes.add(note);
      await database.attachments.add(attachment);
    },
  );

  return { note, attachment };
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
      dismissedTags:
        patch.dismissedTags !== undefined
          ? [...patch.dismissedTags]
          : existing.dismissedTags,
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
    dismissedTags: note.dismissedTags ? [...note.dismissedTags] : undefined,
  };
  await database.notes.put(snapshot);
  return snapshot;
}

export async function purgeNoteAttachments(
  noteId: string,
  database: PocketScannerDB = db,
): Promise<number> {
  return database.attachments.where('noteId').equals(noteId).delete();
}

export async function cleanupOrphanedAttachments(
  database: PocketScannerDB = db,
): Promise<number> {
  return database.transaction(
    'rw',
    database.notes,
    database.attachments,
    async () => {
      const noteIds = new Set(
        (await database.notes.toCollection().primaryKeys()) as string[],
      );
      const attachments = await database.attachments.toArray();
      const orphanedIds = attachments
        .filter((attachment) => !noteIds.has(attachment.noteId))
        .map((attachment) => attachment.id);

      if (orphanedIds.length === 0) {
        return 0;
      }

      await database.attachments.bulkDelete(orphanedIds);
      return orphanedIds.length;
    },
  );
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

export interface DatabaseStats {
  totalNotes: number;
  textCount: number;
  photoCount: number;
  voiceCount: number;
  attachmentsCount: number;
  attachmentsBytes: number;
}

export async function getDatabaseStats(
  database: PocketScannerDB = db,
): Promise<DatabaseStats> {
  return database.transaction(
    'r',
    database.notes,
    database.attachments,
    async () => {
      const notes = await database.notes.toArray();
      const attachments = await database.attachments.toArray();

      let textCount = 0;
      let photoCount = 0;
      let voiceCount = 0;

      for (const note of notes) {
        if (note.type === 'photo') {
          photoCount += 1;
        } else if (note.type === 'voice') {
          voiceCount += 1;
        } else {
          textCount += 1;
        }
      }

      let attachmentsBytes = 0;
      for (const attachment of attachments) {
        attachmentsBytes += attachment.size;
      }

      return {
        totalNotes: notes.length,
        textCount,
        photoCount,
        voiceCount,
        attachmentsCount: attachments.length,
        attachmentsBytes,
      };
    },
  );
}

export async function clearAllData(
  database: PocketScannerDB = db,
): Promise<void> {
  await database.transaction(
    'rw',
    database.notes,
    database.attachments,
    async () => {
      await database.notes.clear();
      await database.attachments.clear();
    },
  );
}

export async function getActiveNotesWithAttachments(
  searchQuery?: string,
  database: PocketScannerDB = db,
): Promise<NoteWithAttachment[]> {
  return database.transaction(
    'r',
    database.notes,
    database.attachments,
    async () => {
      const notes = await getActiveNotes(searchQuery, database);
      if (notes.length === 0) {
        return [];
      }

      const noteIds = notes.map((note) => note.id);
      const attachments = await database.attachments
        .where('noteId')
        .anyOf(noteIds)
        .toArray();

      const attachmentByNoteId = new Map<string, Attachment>();
      for (const attachment of attachments) {
        if (!attachmentByNoteId.has(attachment.noteId)) {
          attachmentByNoteId.set(attachment.noteId, attachment);
        }
      }

      return notes.map((note) => ({
        note,
        attachment: attachmentByNoteId.get(note.id) ?? null,
      }));
    },
  );
}
