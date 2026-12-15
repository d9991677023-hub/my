import { db, type PocketScannerDB } from '../db/database';
import { getActiveNotesWithAttachments } from '../db/notesRepository';
import {
  buildExportBaseName,
  formatDateStamp,
  getExtensionForMimeType,
  serializeNoteToMarkdown,
} from './markdownExport';

export interface ExportProgress {
  processed: number;
  total: number;
  percent: number;
  stage: 'collecting' | 'packing';
}

export interface ZipExportResult {
  blob: Blob;
  fileName: string;
  notesCount: number;
  assetsCount: number;
}

export async function blobToUint8Array(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    const buffer = await blob.arrayBuffer();
    return new Uint8Array(buffer);
  }

  return new Promise<Uint8Array>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(reader.result));
      } else {
        reject(new Error('Не удалось прочитать бинарные данные файла'));
      }
    };
    reader.onerror = () =>
      reject(new Error('Ошибка чтения бинарных данных файла'));
    reader.readAsArrayBuffer(blob);
  });
}

export async function buildExportZip(options: {
  database?: PocketScannerDB;
  onProgress?: (progress: ExportProgress) => void;
} = {}): Promise<ZipExportResult> {
  const database = options.database ?? db;
  const items = await getActiveNotesWithAttachments(undefined, database);
  const total = items.length;

  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const notesFolder = zip.folder('notes');
  const assetsFolder = zip.folder('assets');
  const usedBaseNames = new Map<string, number>();

  let assetsCount = 0;

  options.onProgress?.({
    processed: 0,
    total,
    percent: total === 0 ? 50 : 0,
    stage: 'collecting',
  });

  for (let index = 0; index < items.length; index += 1) {
    const { note, attachment } = items[index];
    const rawBaseName = buildExportBaseName(note);
    const duplicateCount = usedBaseNames.get(rawBaseName) ?? 0;
    usedBaseNames.set(rawBaseName, duplicateCount + 1);
    const baseName =
      duplicateCount === 0 ? rawBaseName : `${rawBaseName}_${duplicateCount + 1}`;

    let assetRelativePath: string | undefined;

    if (attachment && assetsFolder) {
      const ext = getExtensionForMimeType(attachment.mimeType);
      const assetFileName = `${baseName}${ext}`;
      const assetBytes = await blobToUint8Array(attachment.blob);
      assetsFolder.file(assetFileName, assetBytes, { compression: 'STORE' });
      assetRelativePath = `../assets/${assetFileName}`;
      assetsCount += 1;
    }

    if (notesFolder) {
      const markdown = serializeNoteToMarkdown(note, {
        assetRelativePath,
        attachment,
      });
      notesFolder.file(`${baseName}.md`, markdown, { compression: 'DEFLATE' });
    }

    const processed = index + 1;
    options.onProgress?.({
      processed,
      total,
      percent: total === 0 ? 50 : Math.round((processed / total) * 60),
      stage: 'collecting',
    });
  }

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
    },
    (metadata) => {
      options.onProgress?.({
        processed: total,
        total,
        percent: 60 + Math.round(metadata.percent * 0.4),
        stage: 'packing',
      });
    },
  );

  return {
    blob,
    fileName: `pocket-scanner-export-${formatDateStamp()}.zip`,
    notesCount: total,
    assetsCount,
  };
}
