import { useEffect, useState } from 'react';
import { createPhotoNote } from '../../db/notesRepository';
import {
  computeNoteTags,
  type AutoTagSettings,
} from '../../utils/autoTagger';
import { formatBytes } from '../../utils/diagnostics';
import {
  compressImageFile,
  type CompressedImageResult,
} from '../../utils/imageCompression';
import { useObjectUrl } from '../../utils/useObjectUrl';

interface PhotoPreviewSheetProps {
  file: File | null;
  autoTagSettings: AutoTagSettings;
  onClose: () => void;
}

interface PhotoPreviewBodyProps {
  file: File;
  autoTagSettings: AutoTagSettings;
  onClose: () => void;
}

function PhotoPreviewBody({
  file,
  autoTagSettings,
  onClose,
}: PhotoPreviewBodyProps) {
  const [compressed, setCompressed] = useState<CompressedImageResult | null>(
    null,
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [caption, setCaption] = useState('');
  const [saving, setSaving] = useState(false);

  const previewUrl = useObjectUrl(compressed?.blob);

  useEffect(() => {
    let active = true;

    void compressImageFile(file)
      .then((result) => {
        if (active) {
          setCompressed(result);
          setErrorMessage(null);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error
              ? error.message
              : 'Не удалось обработать выбранное изображение',
          );
        }
      });

    return () => {
      active = false;
    };
  }, [file]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose, saving]);

  const handleSave = async () => {
    if (!compressed || saving) {
      return;
    }

    setSaving(true);
    try {
      const trimmedCaption = caption.trim();
      const tags = computeNoteTags({
        type: 'photo',
        content: trimmedCaption,
        settings: autoTagSettings,
      });
      await createPhotoNote({
        content: trimmedCaption,
        tags,
        blob: compressed.blob,
        thumbnailBlob: compressed.thumbnailBlob,
        mimeType: compressed.mimeType,
        size: compressed.size,
      });
      onClose();
    } catch {
      setSaving(false);
      setErrorMessage('Не удалось сохранить фото-заметку в локальную базу.');
    }
  };

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-end justify-center bg-slate-950/60 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-preview-title"
      onClick={() => {
        if (!saving) {
          onClose();
        }
      }}
    >
      <div
        className="animate-sheet-up flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <div>
            <h2
              id="photo-preview-title"
              className="text-base font-bold text-slate-900 dark:text-slate-50"
            >
              Фото-скан
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {compressed
                ? `JPEG · ${formatBytes(compressed.size)} · ${compressed.width}×${compressed.height}`
                : errorMessage
                  ? 'Ошибка обработки'
                  : 'Сжатие изображения…'}
            </p>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-11 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Отмена
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto overscroll-y-contain p-4">
          {errorMessage ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              {errorMessage}
            </div>
          ) : !compressed || !previewUrl ? (
            <div className="flex h-56 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-950/50 dark:text-slate-400">
              Сжимаем фото для офлайн-хранения…
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-950">
              <img
                src={previewUrl}
                alt="Предпросмотр сжатого фото"
                className="max-h-[42dvh] w-full object-contain"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="photo-caption-textarea"
              className="mb-1.5 block text-xs font-medium text-slate-500 dark:text-slate-400"
            >
              Подпись к фото
            </label>
            <textarea
              id="photo-caption-textarea"
              rows={3}
              value={caption}
              onChange={(event) => setCaption(event.target.value)}
              placeholder="Добавьте текстовую подпись (необязательно)…"
              className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-3 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400"
            />
          </div>
        </div>

        <footer className="shrink-0 border-t border-slate-200/80 px-4 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] dark:border-slate-800">
          <button
            type="button"
            disabled={!compressed || saving || Boolean(errorMessage)}
            onClick={() => void handleSave()}
            className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-slate-900 px-4 py-3 text-base font-semibold text-white shadow-xs transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950"
          >
            {saving
              ? 'Сохранение…'
              : compressed
                ? `Сохранить (${formatBytes(compressed.size)})`
                : 'Подготовка…'}
          </button>
        </footer>
      </div>
    </div>
  );
}

export function PhotoPreviewSheet({
  file,
  autoTagSettings,
  onClose,
}: PhotoPreviewSheetProps) {
  if (!file) {
    return null;
  }

  return (
    <PhotoPreviewBody
      key={`${file.name}-${file.size}-${file.lastModified}`}
      file={file}
      autoTagSettings={autoTagSettings}
      onClose={onClose}
    />
  );
}
