import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { clearAllData, getDatabaseStats } from '../../db/notesRepository';
import type { StorageDiagnostics } from '../../types/diagnostics';
import type { AutoTagRule } from '../../utils/autoTagger';
import { formatBytes } from '../../utils/diagnostics';
import { deliverGeneratedFile, isAbortError } from '../../utils/fileDelivery';
import { formatNoteDate } from '../../utils/formatDate';
import { buildJsonBackup, importJsonBackup } from '../../utils/jsonBackup';
import {
  loadOcrModelCachedAt,
  preloadOcrModel,
  type OcrProgress,
} from '../../utils/ocrService';
import { buildExportZip } from '../../utils/zipExport';

interface StorageBackupPanelProps {
  storage: StorageDiagnostics;
  isOnline: boolean;
  autoTagRules: AutoTagRule[];
  lastBackupAt: number | null;
  onBackupCompleted: (timestamp: number) => void;
  onRefreshStorage: () => Promise<void>;
}

interface PendingGeneratedFile {
  blob: Blob;
  fileName: string;
  title: string;
  summary: string;
}

export function StorageBackupPanel({
  storage,
  isOnline,
  autoTagRules,
  lastBackupAt,
  onBackupCompleted,
  onRefreshStorage,
}: StorageBackupPanelProps) {
  const stats = useLiveQuery(() => getDatabaseStats(), []);

  const [busyAction, setBusyAction] = useState<
    'zip' | 'json' | 'import' | 'clear' | 'ocr' | null
  >(null);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [ocrProgress, setOcrProgress] = useState<OcrProgress | null>(null);
  const [ocrModelCachedAt, setOcrModelCachedAt] = useState<number | null>(() =>
    loadOcrModelCachedAt(),
  );
  const [ocrMessage, setOcrMessage] = useState<{
    tone: 'info' | 'error';
    text: string;
  } | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    tone: 'info' | 'error';
    text: string;
  } | null>(null);
  const [pendingFile, setPendingFile] = useState<PendingGeneratedFile | null>(
    null,
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const ocrAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      ocrAbortRef.current?.abort();
    };
  }, []);

  const usageRatio =
    storage.quotaBytes && storage.usageBytes !== null && storage.quotaBytes > 0
      ? Math.min(100, Math.round((storage.usageBytes / storage.quotaBytes) * 100))
      : null;

  const handlePreloadOcrModel = async () => {
    if (busyAction) {
      return;
    }

    const controller = new AbortController();
    ocrAbortRef.current = controller;
    setBusyAction('ocr');
    setOcrMessage(null);
    setOcrProgress({ status: 'Загрузка движка OCR…', percent: 0 });

    try {
      const cachedAt = await preloadOcrModel({
        isOnline,
        signal: controller.signal,
        onProgress: (nextProgress) => setOcrProgress(nextProgress),
      });
      setOcrModelCachedAt(cachedAt);
      setOcrMessage({
        tone: 'info',
        text: 'Словарь rus+eng загружен. OCR готов к работе офлайн.',
      });
    } catch (error) {
      if (isAbortError(error)) {
        setOcrMessage({
          tone: 'info',
          text: 'Предзагрузка словаря отменена.',
        });
      } else {
        setOcrMessage({
          tone: 'error',
          text:
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить модель OCR.',
        });
      }
    } finally {
      ocrAbortRef.current = null;
      setOcrProgress(null);
      setBusyAction(null);
    }
  };

  const handleCancelPreloadOcr = () => {
    ocrAbortRef.current?.abort();
  };

  const handleExportZip = async () => {
    if (busyAction) {
      return;
    }
    setBusyAction('zip');
    setProgressPercent(0);
    setStatusMessage(null);
    setPendingFile(null);

    try {
      const result = await buildExportZip({
        onProgress: (progress) => setProgressPercent(progress.percent),
      });
      const summary = `ZIP готов: ${result.notesCount} заметок, ${result.assetsCount} медиафайлов (${formatBytes(result.blob.size)}).`;
      const delivery = await deliverGeneratedFile(
        result.blob,
        result.fileName,
        'Экспорт заметок (Карманный сканер)',
      );

      if (delivery === 'needs-gesture') {
        setPendingFile({
          blob: result.blob,
          fileName: result.fileName,
          title: 'Экспорт заметок (Карманный сканер)',
          summary,
        });
        setStatusMessage({
          tone: 'info',
          text: `${summary} Нажмите «Сохранить файл» ниже.`,
        });
      } else if (delivery === 'aborted') {
        setStatusMessage({ tone: 'info', text: 'Экспорт отменён.' });
      } else {
        onBackupCompleted(Date.now());
        setStatusMessage({ tone: 'info', text: summary });
      }
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Не удалось собрать ZIP-архив.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportJson = async () => {
    if (busyAction) {
      return;
    }
    setBusyAction('json');
    setProgressPercent(0);
    setStatusMessage(null);
    setPendingFile(null);

    try {
      const result = await buildJsonBackup({
        appVersion: __APP_VERSION__,
        autoTagRules,
        onProgress: (progress) => setProgressPercent(progress.percent),
      });
      const summary = `JSON-бэкап готов: ${result.notesCount} заметок, ${result.attachmentsCount} вложений (${formatBytes(result.blob.size)}).`;
      const delivery = await deliverGeneratedFile(
        result.blob,
        result.fileName,
        'Резервная копия (Карманный сканер)',
      );

      if (delivery === 'needs-gesture') {
        setPendingFile({
          blob: result.blob,
          fileName: result.fileName,
          title: 'Резервная копия (Карманный сканер)',
          summary,
        });
        setStatusMessage({
          tone: 'info',
          text: `${summary} Нажмите «Сохранить файл» ниже.`,
        });
      } else if (delivery === 'aborted') {
        setStatusMessage({ tone: 'info', text: 'Экспорт бэкапа отменён.' });
      } else {
        onBackupCompleted(Date.now());
        setStatusMessage({ tone: 'info', text: summary });
      }
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Не удалось создать JSON-бэкап.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSavePendingFile = async () => {
    if (!pendingFile) {
      return;
    }

    const delivery = await deliverGeneratedFile(
      pendingFile.blob,
      pendingFile.fileName,
      pendingFile.title,
    );

    if (delivery === 'shared' || delivery === 'downloaded') {
      onBackupCompleted(Date.now());
      setStatusMessage({ tone: 'info', text: pendingFile.summary });
      setPendingFile(null);
    }
  };

  const handleImportJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || busyAction) {
      return;
    }

    setBusyAction('import');
    setStatusMessage(null);
    setPendingFile(null);

    try {
      const rawJson = await file.text();
      const report = await importJsonBackup(rawJson);
      await onRefreshStorage();
      setStatusMessage({
        tone: 'info',
        text: `Импорт завершён: добавлено заметок — ${report.importedNotes}, вложений — ${report.importedAttachments}. Пропущено дубликатов: ${report.skippedNotes} заметок, ${report.skippedAttachments} вложений.`,
      });
    } catch (error) {
      setStatusMessage({
        tone: 'error',
        text:
          error instanceof Error
            ? error.message
            : 'Не удалось импортировать файл бэкапа.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleClearAll = async () => {
    if (busyAction) {
      return;
    }
    setBusyAction('clear');
    setStatusMessage(null);
    setPendingFile(null);

    try {
      await clearAllData();
      await onRefreshStorage();
      setConfirmClear(false);
      setStatusMessage({
        tone: 'info',
        text: 'Все заметки и медиафайлы удалены.',
      });
    } catch {
      setStatusMessage({
        tone: 'error',
        text: 'Не удалось очистить локальную базу.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="flex-1 space-y-4 overflow-y-auto overscroll-y-contain p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
      <section className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Хранилище устройства
          </p>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              storage.persistence === 'persisted'
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            }`}
          >
            {storage.persistence === 'persisted'
              ? 'Persist: Да'
              : storage.persistence === 'not-persisted'
                ? 'Persist: Нет'
                : 'Persist: Н/Д'}
          </span>
        </div>

        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {storage.quotaBytes !== null
            ? `Занято ${formatBytes(storage.usageBytes)} из ${formatBytes(storage.quotaBytes)}`
            : 'Квота хранилища недоступна'}
        </p>

        {usageRatio !== null ? (
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-sky-500 transition-all"
              style={{ width: `${Math.max(usageRatio, 2)}%` }}
            />
          </div>
        ) : null}

        <div className="border-t border-slate-200/70 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
          {stats ? (
            <div className="space-y-1">
              <p>
                Всего заметок: <strong>{stats.totalNotes}</strong> (Текст:{' '}
                {stats.textCount} · Фото: {stats.photoCount} · Голос:{' '}
                {stats.voiceCount})
              </p>
              <p>
                Медиафайлов: <strong>{stats.attachmentsCount}</strong> · Вес в
                базе: <strong>{formatBytes(stats.attachmentsBytes)}</strong>
              </p>
            </div>
          ) : (
            <p>Подсчёт записей в IndexedDB…</p>
          )}
        </div>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
            Офлайн-OCR (rus+eng)
          </p>
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              ocrModelCachedAt
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'
            }`}
          >
            {ocrModelCachedAt ? 'Готов' : 'Не загружен'}
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-400">
          {ocrModelCachedAt
            ? `Модель загружена (готов к офлайну) · ${formatNoteDate(ocrModelCachedAt)}`
            : 'Не загружена (~12 МБ при первой загрузке)'}
        </p>

        {busyAction === 'ocr' && ocrProgress ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                {ocrProgress.status} {ocrProgress.percent}%
              </span>
              <button
                type="button"
                onClick={handleCancelPreloadOcr}
                className="min-h-11 shrink-0 rounded-xl px-2.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                Отмена
              </button>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-sky-500 transition-all"
                style={{ width: `${Math.max(4, ocrProgress.percent)}%` }}
              />
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handlePreloadOcrModel()}
            className="flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            Загрузить модель заранее
          </button>
        )}

        {ocrMessage ? (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-xl p-2.5 text-xs leading-relaxed ${
              ocrMessage.tone === 'error'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
            }`}
          >
            {ocrMessage.text}
          </p>
        ) : null}
      </section>

      <section className="space-y-2.5 rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900/90">
        <p className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
          Экспорт и резервная копия
        </p>

        <p className="text-xs text-slate-600 dark:text-slate-400">
          Последний бэкап:{' '}
          <strong className="text-slate-900 dark:text-slate-100">
            {lastBackupAt ? formatNoteDate(lastBackupAt) : 'Бэкап ещё не делался'}
          </strong>
        </p>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportZip()}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50 dark:bg-sky-500 dark:text-slate-950"
          >
            {busyAction === 'zip'
              ? `Сборка ZIP… ${progressPercent}%`
              : 'Экспорт ZIP (Markdown + медиа)'}
          </button>

          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void handleExportJson()}
            className="flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 active:scale-[0.98] disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            {busyAction === 'json'
              ? `Создание JSON… ${progressPercent}%`
              : 'Полный бэкап (JSON)'}
          </button>

          <label
            className={`flex min-h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800 ${
              busyAction !== null ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <span>
              {busyAction === 'import' ? 'Импорт…' : 'Импорт из JSON'}
            </span>
            <input
              type="file"
              accept=".json,application/json"
              disabled={busyAction !== null}
              onChange={(event) => void handleImportJson(event)}
              className="sr-only"
            />
          </label>
        </div>

        {pendingFile ? (
          <button
            type="button"
            onClick={() => void handleSavePendingFile()}
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition active:scale-[0.98]"
          >
            Сохранить файл ({pendingFile.fileName})
          </button>
        ) : null}

        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className={`rounded-xl p-2.5 text-xs leading-relaxed ${
              statusMessage.tone === 'error'
                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
                : 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-200'
            }`}
          >
            {statusMessage.text}
          </p>
        ) : null}
      </section>

      <section className="space-y-2.5 rounded-2xl border border-rose-200 bg-rose-50/50 p-3.5 dark:border-rose-900/60 dark:bg-rose-950/20">
        <p className="text-xs font-semibold tracking-wide text-rose-700 uppercase dark:text-rose-300">
          Опасная зона
        </p>

        {!confirmClear ? (
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => setConfirmClear(true)}
            className="flex min-h-11 w-full items-center justify-center rounded-xl border border-rose-300 bg-white px-4 py-2 text-sm font-semibold text-rose-600 transition hover:bg-rose-50 active:scale-[0.98] disabled:opacity-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/40"
          >
            Очистить все данные
          </button>
        ) : (
          <div className="space-y-2">
            <p className="text-xs leading-relaxed text-rose-800 dark:text-rose-200">
              Удалить все заметки, фото и голосовые записи с устройства безвозвратно?
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => setConfirmClear(false)}
                className="flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleClearAll()}
                className="flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-3 py-2 text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-50"
              >
                {busyAction === 'clear' ? 'Удаление…' : 'Да, удалить всё'}
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
