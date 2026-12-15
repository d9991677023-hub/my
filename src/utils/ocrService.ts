export const OCR_LANGUAGES = 'rus+eng';
export const OCR_TESSDATA_FAST_LANG_PATH =
  'https://tessdata.projectnaptha.com/4.0.0_fast';
export const OCR_MODEL_CACHED_AT_STORAGE_KEY =
  'pocket-scanner:ocr-model-cached-at';

export const OCR_OFFLINE_MODEL_MISSING_MESSAGE =
  'Для первой загрузки словаря rus+eng нужен интернет (~12 МБ). После загрузки распознавание будет работать полностью офлайн.';

export interface OcrProgress {
  status: string;
  percent: number;
}

export interface OcrWorkerLike {
  recognize: (image: Blob | string) => Promise<{ data: { text: string } }>;
  terminate: () => Promise<unknown>;
}

export interface TesseractModuleLike {
  createWorker: (
    langs: string,
    oem?: number,
    options?: {
      langPath?: string;
      logger?: (message: { status?: string; progress?: number }) => void;
    },
  ) => Promise<OcrWorkerLike>;
}

export type TesseractLoader = () => Promise<TesseractModuleLike>;

const defaultLoadTesseract: TesseractLoader = async () => {
  const mod = await import('tesseract.js');
  return mod as unknown as TesseractModuleLike;
};

let activeOcrTask = false;

export function isOcrRunning(): boolean {
  return activeOcrTask;
}

export function loadOcrModelCachedAt(): number | null {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(OCR_MODEL_CACHED_AT_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveOcrModelCachedAt(timestamp: number = Date.now()): number {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(
        OCR_MODEL_CACHED_AT_STORAGE_KEY,
        String(timestamp),
      );
    } catch {
      // Ignore storage quota / private mode restrictions
    }
  }
  return timestamp;
}

function createAbortError(): Error {
  const error = new Error('Распознавание отменено');
  error.name = 'AbortError';
  return error;
}

export function mapTesseractStatusToRussian(
  rawStatus: string | undefined,
): string {
  const status = (rawStatus ?? '').toLowerCase();

  if (status.includes('loading tesseract') || status.includes('initializing tesseract')) {
    return 'Загрузка движка OCR…';
  }
  if (status.includes('loading language')) {
    return 'Загрузка языковой модели rus+eng…';
  }
  if (status.includes('initializing api')) {
    return 'Подготовка распознавания…';
  }
  if (status.includes('recognizing text')) {
    return 'Распознавание текста…';
  }
  return 'Обработка изображения…';
}

async function runWithOcrWorker<T>(options: {
  isOnline: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: OcrProgress) => void;
  loadTesseract?: TesseractLoader;
  task: (worker: OcrWorkerLike) => Promise<T>;
}): Promise<T> {
  if (activeOcrTask) {
    throw new Error('Распознавание текста уже выполняется. Дождитесь завершения.');
  }

  if (options.signal?.aborted) {
    throw createAbortError();
  }

  if (!options.isOnline && loadOcrModelCachedAt() === null) {
    throw new Error(OCR_OFFLINE_MODEL_MISSING_MESSAGE);
  }

  activeOcrTask = true;
  let worker: OcrWorkerLike | null = null;
  let aborted = false;

  const terminateWorkerSafely = async () => {
    const target = worker;
    worker = null;
    if (!target) {
      return;
    }
    try {
      await target.terminate();
    } catch {
      // Ignore terminate errors on cancellation
    }
  };

  let rejectOnAbort: ((reason?: unknown) => void) | undefined;
  const abortPromise = new Promise<never>((_resolve, reject) => {
    rejectOnAbort = reject;
  });

  const handleAbort = () => {
    aborted = true;
    void terminateWorkerSafely();
    rejectOnAbort?.(createAbortError());
  };

  options.signal?.addEventListener('abort', handleAbort, { once: true });

  try {
    options.onProgress?.({
      status: 'Загрузка движка OCR…',
      percent: 0,
    });

    const loader = options.loadTesseract ?? defaultLoadTesseract;
    const tesseract = await Promise.race([loader(), abortPromise]);

    if (aborted || options.signal?.aborted) {
      throw createAbortError();
    }

    worker = await Promise.race([
      tesseract.createWorker(OCR_LANGUAGES, 1, {
        langPath: OCR_TESSDATA_FAST_LANG_PATH,
        logger: (message) => {
          if (aborted || options.signal?.aborted) {
            return;
          }
          const rawProgress =
            typeof message.progress === 'number' && Number.isFinite(message.progress)
              ? message.progress
              : 0;
          const percent = Math.max(0, Math.min(100, Math.round(rawProgress * 100)));
          options.onProgress?.({
            status: mapTesseractStatusToRussian(message.status),
            percent,
          });
        },
      }),
      abortPromise,
    ]);

    saveOcrModelCachedAt();

    if (aborted || options.signal?.aborted) {
      throw createAbortError();
    }

    const result = await Promise.race([options.task(worker), abortPromise]);

    if (aborted || options.signal?.aborted) {
      throw createAbortError();
    }

    return result;
  } catch (error) {
    if (aborted || options.signal?.aborted) {
      throw createAbortError();
    }
    throw error;
  } finally {
    options.signal?.removeEventListener('abort', handleAbort);
    await terminateWorkerSafely();
    activeOcrTask = false;
  }
}

export async function preloadOcrModel(options: {
  isOnline: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: OcrProgress) => void;
  loadTesseract?: TesseractLoader;
}): Promise<number> {
  await runWithOcrWorker({
    ...options,
    task: async () => undefined,
  });

  return loadOcrModelCachedAt() ?? saveOcrModelCachedAt();
}

export async function recognizeImageText(options: {
  image: Blob;
  isOnline: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: OcrProgress) => void;
  loadTesseract?: TesseractLoader;
}): Promise<string> {
  return runWithOcrWorker({
    isOnline: options.isOnline,
    signal: options.signal,
    onProgress: options.onProgress,
    loadTesseract: options.loadTesseract,
    task: async (worker) => {
      const response = await worker.recognize(options.image);
      return response.data.text ?? '';
    },
  });
}
