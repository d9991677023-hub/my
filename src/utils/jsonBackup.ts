import { db, type PocketScannerDB } from '../db/database';
import type { Attachment, Note, NoteType } from '../types/note';
import type { AutoTagRule } from './autoTagger';
import { formatDateStamp } from './markdownExport';
import { blobToUint8Array } from './zipExport';

const BASE64_CHUNK_SIZE = 8192;

export interface SerializedAttachment {
  id: string;
  noteId: string;
  mimeType: string;
  size: number;
  durationSec?: number;
  createdAt: number;
  blobBase64: string;
  thumbnailBase64: string | null;
}

export interface JsonBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  appVersion: string;
  notes: Note[];
  attachments: SerializedAttachment[];
  autoTagRules?: AutoTagRule[];
}

export interface JsonBackupResult {
  blob: Blob;
  fileName: string;
  notesCount: number;
  attachmentsCount: number;
}

export interface JsonImportReport {
  importedNotes: number;
  skippedNotes: number;
  importedAttachments: number;
  skippedAttachments: number;
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
    const chunk = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    let chunkString = '';
    for (let index = 0; index < chunk.length; index += 1) {
      chunkString += String.fromCharCode(chunk[index]);
    }
    binary += chunkString;
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = await blobToUint8Array(blob);
  return uint8ArrayToBase64(bytes);
}

export function base64ToBlob(base64: string, mimeType: string): Blob {
  const bytes = base64ToUint8Array(base64);
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  return new Blob([copy.buffer], { type: mimeType });
}

export async function buildJsonBackup(options: {
  database?: PocketScannerDB;
  appVersion: string;
  autoTagRules?: AutoTagRule[];
  onProgress?: (progress: { processed: number; total: number; percent: number }) => void;
}): Promise<JsonBackupResult> {
  const database = options.database ?? db;
  const [notes, attachments] = await database.transaction(
    'r',
    database.notes,
    database.attachments,
    async () => {
      const allNotes = await database.notes.toArray();
      const allAttachments = await database.attachments.toArray();
      return [allNotes, allAttachments] as const;
    },
  );

  const total = attachments.length;
  const serializedAttachments: SerializedAttachment[] = [];

  options.onProgress?.({
    processed: 0,
    total,
    percent: total === 0 ? 90 : 0,
  });

  for (let index = 0; index < attachments.length; index += 1) {
    const attachment = attachments[index];
    const blobBase64 = await blobToBase64(attachment.blob);
    const thumbnailBase64 = attachment.thumbnailBlob
      ? await blobToBase64(attachment.thumbnailBlob)
      : null;

    serializedAttachments.push({
      id: attachment.id,
      noteId: attachment.noteId,
      mimeType: attachment.mimeType,
      size: attachment.size,
      durationSec: attachment.durationSec,
      createdAt: attachment.createdAt,
      blobBase64,
      thumbnailBase64,
    });

    const processed = index + 1;
    options.onProgress?.({
      processed,
      total,
      percent: total === 0 ? 90 : Math.round((processed / total) * 90),
    });
  }

  const payload: JsonBackupPayload = {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    appVersion: options.appVersion,
    notes,
    attachments: serializedAttachments,
    autoTagRules: options.autoTagRules,
  };

  const json = JSON.stringify(payload);
  const blob = new Blob([json], { type: 'application/json' });

  options.onProgress?.({
    processed: total,
    total,
    percent: 100,
  });

  return {
    blob,
    fileName: `pocket-scanner-backup-${formatDateStamp()}.json`,
    notesCount: notes.length,
    attachmentsCount: serializedAttachments.length,
  };
}

function isNoteType(value: unknown): value is NoteType {
  return value === 'text' || value === 'photo' || value === 'voice';
}

function validateNote(raw: unknown): Note {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Некорректная запись заметки в файле бэкапа.');
  }

  const item = raw as Record<string, unknown>;
  if (
    typeof item.id !== 'string' ||
    !item.id ||
    !isNoteType(item.type) ||
    typeof item.content !== 'string' ||
    !Array.isArray(item.tags) ||
    !item.tags.every((tag) => typeof tag === 'string') ||
    typeof item.pinned !== 'boolean' ||
    typeof item.createdAt !== 'number' ||
    !Number.isFinite(item.createdAt) ||
    typeof item.updatedAt !== 'number' ||
    !Number.isFinite(item.updatedAt) ||
    typeof item.archived !== 'boolean'
  ) {
    throw new Error('Некорректные поля заметки в файле бэкапа.');
  }

  const dismissedTags = Array.isArray(item.dismissedTags)
    ? item.dismissedTags.filter((tag): tag is string => typeof tag === 'string')
    : undefined;

  return {
    id: item.id,
    type: item.type,
    content: item.content,
    tags: [...item.tags],
    dismissedTags,
    pinned: item.pinned,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    archived: item.archived,
  };
}

function decodeSerializedAttachment(raw: unknown): Attachment {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Некорректная запись вложения в файле бэкапа.');
  }

  const item = raw as Record<string, unknown>;
  if (
    typeof item.id !== 'string' ||
    !item.id ||
    typeof item.noteId !== 'string' ||
    !item.noteId ||
    typeof item.mimeType !== 'string' ||
    !item.mimeType ||
    typeof item.size !== 'number' ||
    !Number.isFinite(item.size) ||
    typeof item.createdAt !== 'number' ||
    !Number.isFinite(item.createdAt) ||
    typeof item.blobBase64 !== 'string' ||
    (item.thumbnailBase64 !== null && typeof item.thumbnailBase64 !== 'string')
  ) {
    throw new Error('Некорректные поля вложения в файле бэкапа.');
  }

  if (
    item.durationSec !== undefined &&
    (typeof item.durationSec !== 'number' || !Number.isFinite(item.durationSec))
  ) {
    throw new Error('Некорректная длительность аудио в файле бэкапа.');
  }

  let blob: Blob;
  let thumbnailBlob: Blob | null = null;
  try {
    blob = base64ToBlob(item.blobBase64, item.mimeType);
    if (item.thumbnailBase64 !== null) {
      thumbnailBlob = base64ToBlob(item.thumbnailBase64, 'image/jpeg');
    }
  } catch {
    throw new Error('Повреждённые медиаданные в файле бэкапа.');
  }

  return {
    id: item.id,
    noteId: item.noteId,
    mimeType: item.mimeType,
    blob,
    thumbnailBlob,
    size: item.size,
    durationSec: item.durationSec,
    createdAt: item.createdAt,
  };
}

export async function importJsonBackup(
  rawJson: string,
  database: PocketScannerDB = db,
): Promise<JsonImportReport> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Файл не является корректным JSON.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Некорректная структура файла бэкапа.');
  }

  const payload = parsed as Record<string, unknown>;
  if (payload.schemaVersion !== 1) {
    throw new Error(
      'Неподдерживаемая версия бэкапа (ожидается schemaVersion: 1).',
    );
  }

  if (!Array.isArray(payload.notes) || !Array.isArray(payload.attachments)) {
    throw new Error('В файле бэкапа отсутствуют разделы notes или attachments.');
  }

  const validatedNotes = payload.notes.map(validateNote);
  const decodedAttachments = payload.attachments.map(decodeSerializedAttachment);

  return database.transaction(
    'rw',
    database.notes,
    database.attachments,
    async () => {
      const existingNoteIds = new Set(
        (await database.notes.toCollection().primaryKeys()) as string[],
      );
      const existingAttachmentIds = new Set(
        (await database.attachments.toCollection().primaryKeys()) as string[],
      );

      const newNotes: Note[] = [];
      let skippedNotes = 0;

      for (const note of validatedNotes) {
        if (existingNoteIds.has(note.id)) {
          skippedNotes += 1;
          continue;
        }
        existingNoteIds.add(note.id);
        newNotes.push(note);
      }

      const newAttachments: Attachment[] = [];
      let skippedAttachments = 0;

      for (const attachment of decodedAttachments) {
        if (existingAttachmentIds.has(attachment.id)) {
          skippedAttachments += 1;
          continue;
        }
        existingAttachmentIds.add(attachment.id);
        newAttachments.push(attachment);
      }

      if (newNotes.length > 0) {
        await database.notes.bulkAdd(newNotes);
      }

      if (newAttachments.length > 0) {
        await database.attachments.bulkAdd(newAttachments);
      }

      return {
        importedNotes: newNotes.length,
        skippedNotes,
        importedAttachments: newAttachments.length,
        skippedAttachments,
      };
    },
  );
}
