import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/database';
import {
  createNote,
  createPhotoNote,
  createVoiceNote,
} from '../db/notesRepository';
import {
  base64ToUint8Array,
  buildJsonBackup,
  importJsonBackup,
  uint8ArrayToBase64,
} from './jsonBackup';

describe('jsonBackup', () => {
  beforeEach(async () => {
    await db.notes.clear();
    await db.attachments.clear();
  });

  it('encodes and decodes large binary buffers in chunks without stack overflow', () => {
    const large = new Uint8Array(180_000);
    for (let i = 0; i < large.length; i += 1) {
      large[i] = i % 251;
    }

    const encoded = uint8ArrayToBase64(large);
    const decoded = base64ToUint8Array(encoded);
    expect(decoded).toEqual(large);
  });

  it('performs full export/import roundtrip and deduplicates on repeated import', async () => {
    const textNote = await createNote({
      content: 'Обычная заметка #идея',
      tags: ['идея'],
      pinned: true,
    });

    const photoBytes = new Uint8Array([10, 20, 30, 40, 50, 60]);
    const thumbBytes = new Uint8Array([1, 2, 3]);
    const photoEntry = await createPhotoNote({
      content: 'Скан паспорта',
      tags: ['скан'],
      blob: new Blob([photoBytes], { type: 'image/jpeg' }),
      thumbnailBlob: new Blob([thumbBytes], { type: 'image/jpeg' }),
      size: photoBytes.byteLength,
    });

    const voiceBytes = new Uint8Array([99, 98, 97, 96]);
    const voiceEntry = await createVoiceNote({
      content: 'Голос',
      tags: ['голос'],
      blob: new Blob([voiceBytes], { type: 'audio/mp4' }),
      mimeType: 'audio/mp4',
      durationSec: 9,
      size: voiceBytes.byteLength,
    });

    const backup = await buildJsonBackup({ appVersion: '0.5.0' });
    expect(backup.fileName).toMatch(/^pocket-scanner-backup-\d{4}-\d{2}-\d{2}\.json$/);
    expect(backup.notesCount).toBe(3);
    expect(backup.attachmentsCount).toBe(2);

    const rawJson = await backup.blob.text();

    // Wipe DB and import
    await db.notes.clear();
    await db.attachments.clear();

    const firstImport = await importJsonBackup(rawJson);
    expect(firstImport).toEqual({
      importedNotes: 3,
      skippedNotes: 0,
      importedAttachments: 2,
      skippedAttachments: 0,
    });

    const restoredText = await db.notes.get(textNote.id);
    expect(restoredText).toEqual(textNote);

    const restoredPhotoAttachment = await db.attachments.get(
      photoEntry.attachment!.id,
    );
    expect(restoredPhotoAttachment?.mimeType).toBe('image/jpeg');
    expect(restoredPhotoAttachment?.size).toBe(photoBytes.byteLength);
    expect(
      new Uint8Array(await restoredPhotoAttachment!.blob.arrayBuffer()),
    ).toEqual(photoBytes);
    expect(
      new Uint8Array(await restoredPhotoAttachment!.thumbnailBlob!.arrayBuffer()),
    ).toEqual(thumbBytes);

    const restoredVoiceAttachment = await db.attachments.get(
      voiceEntry.attachment!.id,
    );
    expect(restoredVoiceAttachment?.mimeType).toBe('audio/mp4');
    expect(restoredVoiceAttachment?.durationSec).toBe(9);
    expect(
      new Uint8Array(await restoredVoiceAttachment!.blob.arrayBuffer()),
    ).toEqual(voiceBytes);

    // Repeat import skips all existing records without overwriting
    const secondImport = await importJsonBackup(rawJson);
    expect(secondImport).toEqual({
      importedNotes: 0,
      skippedNotes: 3,
      importedAttachments: 0,
      skippedAttachments: 2,
    });
  });

  it('rejects invalid JSON or unsupported schemaVersion with clear Russian error', async () => {
    await expect(importJsonBackup('{broken json')).rejects.toThrow(
      'корректным JSON',
    );
    await expect(
      importJsonBackup(JSON.stringify({ schemaVersion: 99, notes: [], attachments: [] })),
    ).rejects.toThrow('schemaVersion');
    await expect(
      importJsonBackup(JSON.stringify({ schemaVersion: 1, notes: 'bad', attachments: [] })),
    ).rejects.toThrow();
  });
});
