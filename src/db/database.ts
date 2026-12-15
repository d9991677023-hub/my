import Dexie, { type EntityTable } from 'dexie';
import type { Attachment, Note } from '../types/note';

export class PocketScannerDB extends Dexie {
  notes!: EntityTable<Note, 'id'>;
  attachments!: EntityTable<Attachment, 'id'>;

  constructor(name = 'pocket-scanner-db') {
    super(name);
    this.version(1).stores({
      notes: 'id, type, *tags, createdAt, updatedAt, archived, pinned',
      attachments: 'id, noteId',
    });
  }
}

export const db = new PocketScannerDB();
