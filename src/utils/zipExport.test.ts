import JSZip from 'jszip';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../db/database';
import {
  createNote,
  createPhotoNote,
  createVoiceNote,
} from '../db/notesRepository';
import { blobToUint8Array, buildExportZip } from './zipExport';

describe('zipExport', () => {
  beforeEach(async () => {
    await db.notes.clear();
    await db.attachments.clear();
  });

  it('builds a ZIP with notes/*.md and assets/* excluding archived notes', async () => {
    await createNote({
      content: 'Текстовая заметка #идея',
      tags: ['идея'],
      createdAt: Date.UTC(2026, 11, 15, 12, 0, 0),
    });

    const photoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);
    await createPhotoNote({
      content: 'Скан договора',
      tags: ['скан', 'документ'],
      blob: new Blob([photoBytes], { type: 'image/jpeg' }),
      thumbnailBlob: new Blob([new Uint8Array([1, 2])], { type: 'image/jpeg' }),
      createdAt: Date.UTC(2026, 11, 15, 12, 5, 0),
    });

    const audioBytes = new Uint8Array([0x00, 0x00, 0x00, 0x18]);
    await createVoiceNote({
      content: 'Голосовая пометка',
      tags: ['голос'],
      blob: new Blob([audioBytes], { type: 'audio/mp4' }),
      mimeType: 'audio/mp4',
      durationSec: 18,
      createdAt: Date.UTC(2026, 11, 15, 12, 10, 0),
    });

    await createNote({
      content: 'Архивная запись',
      archived: true,
      createdAt: Date.UTC(2026, 11, 15, 12, 15, 0),
    });

    const progressUpdates: number[] = [];
    const result = await buildExportZip({
      onProgress: (p) => progressUpdates.push(p.percent),
    });

    expect(result.notesCount).toBe(3);
    expect(result.assetsCount).toBe(2);
    expect(result.fileName).toMatch(/^pocket-scanner-export-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(progressUpdates.length).toBeGreaterThan(0);

    const zipBytes = await blobToUint8Array(result.blob);
    const loadedZip = await JSZip.loadAsync(zipBytes);
    const fileNames = Object.keys(loadedZip.files).filter(
      (name) => !loadedZip.files[name].dir,
    );

    const mdFiles = fileNames.filter((name) => name.startsWith('notes/') && name.endsWith('.md'));
    const assetFiles = fileNames.filter((name) => name.startsWith('assets/'));

    expect(mdFiles).toHaveLength(3);
    expect(assetFiles).toHaveLength(2);
    expect(assetFiles.some((name) => name.endsWith('.jpg'))).toBe(true);
    expect(assetFiles.some((name) => name.endsWith('.m4a'))).toBe(true);

    const mdContents = await Promise.all(
      mdFiles.map((name) => loadedZip.file(name)!.async('string')),
    );
    expect(mdContents.some((text) => text.includes('Текстовая заметка #идея'))).toBe(true);
    expect(mdContents.some((text) => text.includes('![Скан](../assets/'))).toBe(true);
    expect(mdContents.some((text) => text.includes('[Голосовая заметка (00:18)](../assets/'))).toBe(true);
    expect(mdContents.some((text) => text.includes('Архивная запись'))).toBe(false);
  });
});
