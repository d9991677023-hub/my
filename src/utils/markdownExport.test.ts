import { describe, expect, it } from 'vitest';
import type { Attachment, Note } from '../types/note';
import {
  getExtensionForMimeType,
  serializeNoteToMarkdown,
} from './markdownExport';

describe('markdownExport', () => {
  it('maps mimeType to proper file extensions', () => {
    expect(getExtensionForMimeType('image/jpeg')).toBe('.jpg');
    expect(getExtensionForMimeType('image/png')).toBe('.png');
    expect(getExtensionForMimeType('image/webp')).toBe('.webp');
    expect(getExtensionForMimeType('audio/mp4')).toBe('.m4a');
    expect(getExtensionForMimeType('audio/mp4;codecs=mp4a.40.2')).toBe('.m4a');
    expect(getExtensionForMimeType('audio/aac')).toBe('.m4a');
    expect(getExtensionForMimeType('audio/webm;codecs=opus')).toBe('.webm');
    expect(getExtensionForMimeType('application/octet-stream')).toBe('.bin');
  });

  it('serializes text note with valid YAML frontmatter and escaped quotes', () => {
    const note: Note = {
      id: '12345678-aaaa-bbbb-cccc-1234567890ab',
      type: 'text',
      content: 'Заметка с "кавычками": тест',
      tags: ['идея', 'тег-"1"'],
      pinned: true,
      createdAt: Date.UTC(2026, 11, 15, 20, 30, 0),
      updatedAt: Date.UTC(2026, 11, 15, 20, 31, 0),
      archived: false,
    };

    const md = serializeNoteToMarkdown(note);
    expect(md).toContain('id: "12345678-aaaa-bbbb-cccc-1234567890ab"');
    expect(md).toContain('type: "text"');
    expect(md).toContain('created: "2026-12-15T20:30:00.000Z"');
    expect(md).toContain('updated: "2026-12-15T20:31:00.000Z"');
    expect(md).toContain('pinned: true');
    expect(md).toContain('  - "идея"');
    expect(md).toContain('  - "тег-\\"1\\""');
    expect(md).toContain('Заметка с "кавычками": тест');
  });

  it('includes photo and voice markdown links when assetRelativePath is provided', () => {
    const photoNote: Note = {
      id: 'photo-id-123',
      type: 'photo',
      content: 'Чек из магазина',
      tags: ['скан', 'чек'],
      pinned: false,
      createdAt: Date.UTC(2026, 11, 15, 10, 0, 0),
      updatedAt: Date.UTC(2026, 11, 15, 10, 0, 0),
      archived: false,
    };

    const photoMd = serializeNoteToMarkdown(photoNote, {
      assetRelativePath: '../assets/2026-12-15_10-00_photo-.jpg',
    });
    expect(photoMd).toContain('![Скан](../assets/2026-12-15_10-00_photo-.jpg)');
    expect(photoMd).toContain('Чек из магазина');

    const voiceNote: Note = {
      id: 'voice-id-456',
      type: 'voice',
      content: '',
      tags: ['голос'],
      pinned: false,
      createdAt: Date.UTC(2026, 11, 15, 11, 0, 0),
      updatedAt: Date.UTC(2026, 11, 15, 11, 0, 0),
      archived: false,
    };
    const voiceAttachment: Attachment = {
      id: 'att-1',
      noteId: voiceNote.id,
      mimeType: 'audio/mp4',
      blob: new Blob(['audio'], { type: 'audio/mp4' }),
      thumbnailBlob: null,
      size: 5,
      durationSec: 65,
      createdAt: voiceNote.createdAt,
    };

    const voiceMd = serializeNoteToMarkdown(voiceNote, {
      assetRelativePath: '../assets/2026-12-15_11-00_voice-.m4a',
      attachment: voiceAttachment,
    });
    expect(voiceMd).toContain(
      '[Голосовая заметка (01:05)](../assets/2026-12-15_11-00_voice-.m4a)',
    );
  });
});
