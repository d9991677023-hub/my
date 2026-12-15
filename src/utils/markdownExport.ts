import type { Attachment, Note } from '../types/note';
import { formatDuration } from './audioRecorder';

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function formatDateStamp(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getExtensionForMimeType(mimeType: string): string {
  const base = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';

  if (base === 'image/jpeg' || base === 'image/jpg') {
    return '.jpg';
  }
  if (base === 'image/png') {
    return '.png';
  }
  if (base === 'image/webp') {
    return '.webp';
  }
  if (base === 'audio/mp4' || base === 'audio/aac' || base === 'audio/x-m4a' || base === 'audio/m4a') {
    return '.m4a';
  }
  if (base === 'audio/webm') {
    return '.webm';
  }
  return '.bin';
}

export function buildExportBaseName(note: Note): string {
  const date = new Date(note.createdAt);
  const datePart = formatDateStamp(date);
  const timePart = `${pad2(date.getHours())}-${pad2(date.getMinutes())}`;
  const shortId = note.id.slice(0, 6);
  return `${datePart}_${timePart}_${shortId}`;
}

export function escapeYamlString(value: string): string {
  return JSON.stringify(value);
}

export interface SerializeMarkdownOptions {
  assetRelativePath?: string;
  attachment?: Attachment | null;
}

export function serializeNoteToMarkdown(
  note: Note,
  options: SerializeMarkdownOptions = {},
): string {
  const lines: string[] = [
    '---',
    `id: ${escapeYamlString(note.id)}`,
    `type: ${escapeYamlString(note.type)}`,
    `created: ${escapeYamlString(new Date(note.createdAt).toISOString())}`,
    `updated: ${escapeYamlString(new Date(note.updatedAt).toISOString())}`,
    `pinned: ${note.pinned ? 'true' : 'false'}`,
  ];

  if (note.tags.length === 0) {
    lines.push('tags: []');
  } else {
    lines.push('tags:');
    for (const tag of note.tags) {
      lines.push(`  - ${escapeYamlString(tag)}`);
    }
  }

  lines.push('---');

  const bodyParts: string[] = [];

  if (options.assetRelativePath) {
    if (note.type === 'photo') {
      bodyParts.push(`![Скан](${options.assetRelativePath})`);
    } else if (note.type === 'voice') {
      const durationLabel =
        options.attachment?.durationSec !== undefined
          ? ` (${formatDuration(options.attachment.durationSec)})`
          : '';
      bodyParts.push(
        `[Голосовая заметка${durationLabel}](${options.assetRelativePath})`,
      );
    }
  }

  if (note.content.trim().length > 0) {
    bodyParts.push(note.content);
  }

  if (bodyParts.length > 0) {
    return `${lines.join('\n')}\n\n${bodyParts.join('\n\n')}\n`;
  }

  return `${lines.join('\n')}\n`;
}
