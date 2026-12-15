import type { Attachment, Note } from '../types/note';
import {
  buildExportBaseName,
  getExtensionForMimeType,
  serializeNoteToMarkdown,
} from './markdownExport';

export function isAbortError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name: unknown }).name === 'AbortError',
  );
}

export function isNotAllowedError(error: unknown): boolean {
  return Boolean(
    error &&
      typeof error === 'object' &&
      'name' in error &&
      (error as { name: unknown }).name === 'NotAllowedError',
  );
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to legacy execCommand copy below
    }
  }

  if (typeof document === 'undefined' || !document.body) {
    return false;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.top = '-9999px';
  textarea.style.left = '-9999px';
  textarea.style.fontSize = '16px';
  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
}

export function triggerAnchorDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export type FileDeliveryResult =
  | 'shared'
  | 'aborted'
  | 'downloaded'
  | 'needs-gesture';

export async function deliverGeneratedFile(
  blob: Blob,
  fileName: string,
  title: string,
): Promise<FileDeliveryResult> {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File !== 'undefined'
  ) {
    const file = new File([blob], fileName, {
      type: blob.type || 'application/octet-stream',
    });

    if (
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({ files: [file], title });
        return 'shared';
      } catch (error) {
        if (isAbortError(error)) {
          return 'aborted';
        }
        if (isNotAllowedError(error)) {
          return 'needs-gesture';
        }
      }
    }
  }

  triggerAnchorDownload(blob, fileName);
  return 'downloaded';
}

export type ShareSingleNoteResult =
  | 'shared'
  | 'aborted'
  | 'copied'
  | 'downloaded'
  | 'failed';

export async function shareSingleNote(
  note: Note,
  attachment: Attachment | null,
): Promise<ShareSingleNoteResult> {
  const markdown = serializeNoteToMarkdown(note, { attachment });

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (attachment && typeof File !== 'undefined') {
      const ext = getExtensionForMimeType(attachment.mimeType);
      const fileName = `${buildExportBaseName(note)}${ext}`;
      const file = new File([attachment.blob], fileName, {
        type:
          attachment.mimeType ||
          attachment.blob.type ||
          'application/octet-stream',
      });

      if (
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            text: note.content.trim() || undefined,
            title: 'Карманный сканер',
          });
          return 'shared';
        } catch (error) {
          if (isAbortError(error)) {
            return 'aborted';
          }
          // Fall through to text share / fallback
        }
      }
    }

    try {
      await navigator.share({
        title: 'Карманный сканер',
        text: markdown,
      });
      return 'shared';
    } catch (error) {
      if (isAbortError(error)) {
        return 'aborted';
      }
    }
  }

  const copied = await copyTextToClipboard(markdown);
  if (copied) {
    return 'copied';
  }

  if (attachment) {
    const ext = getExtensionForMimeType(attachment.mimeType);
    triggerAnchorDownload(attachment.blob, `${buildExportBaseName(note)}${ext}`);
    return 'downloaded';
  }

  return 'failed';
}
