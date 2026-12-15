import { beforeEach, describe, expect, it, vi } from 'vitest';
import { computeNoteTags, getDefaultAutoTagSettings } from './autoTagger';
import { mergeOcrText } from './ocrMerge';
import {
  isOcrRunning,
  loadOcrModelCachedAt,
  OCR_LANGUAGES,
  OCR_OFFLINE_MODEL_MISSING_MESSAGE,
  OCR_TESSDATA_FAST_LANG_PATH,
  preloadOcrModel,
  recognizeImageText,
  type OcrProgress,
  type TesseractLoader,
} from './ocrService';

describe('ocrService', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('reports Russian progress, uses rus+eng fast models, caches flag, and terminates worker on success', async () => {
    const terminateMock = vi.fn().mockResolvedValue(undefined);
    const recognizeMock = vi
      .fn()
      .mockResolvedValue({ data: { text: 'Оплата чек 500 руб' } });

    const createWorkerMock = vi.fn(
      async (
        _langs: string,
        _oem?: number,
        options?: {
          langPath?: string;
          logger?: (msg: { status?: string; progress?: number }) => void;
        },
      ) => {
        options?.logger?.({ status: 'loading language traineddata', progress: 0.5 });
        options?.logger?.({ status: 'recognizing text', progress: 1 });
        return {
          recognize: recognizeMock,
          terminate: terminateMock,
        };
      },
    );

    const loader: TesseractLoader = async () => ({
      createWorker: createWorkerMock,
    });

    const progresses: OcrProgress[] = [];
    const text = await recognizeImageText({
      image: new Blob(['img'], { type: 'image/jpeg' }),
      isOnline: true,
      onProgress: (p) => progresses.push(p),
      loadTesseract: loader,
    });

    expect(text).toBe('Оплата чек 500 руб');
    expect(createWorkerMock).toHaveBeenCalledWith(
      OCR_LANGUAGES,
      1,
      expect.objectContaining({ langPath: OCR_TESSDATA_FAST_LANG_PATH }),
    );
    expect(terminateMock).toHaveBeenCalledTimes(1);
    expect(isOcrRunning()).toBe(false);
    expect(loadOcrModelCachedAt()).not.toBeNull();
    expect(progresses.some((p) => p.status.includes('rus+eng') && p.percent === 50)).toBe(true);
    expect(progresses.some((p) => p.status.includes('Распознавание') && p.percent === 100)).toBe(true);
  });

  it('guarantees worker.terminate() on recognition error and blocks concurrent OCR tasks', async () => {
    const terminateMock = vi.fn().mockResolvedValue(undefined);
    let resolveRecognize!: (value: { data: { text: string } }) => void;

    const loader: TesseractLoader = async () => ({
      createWorker: async () => ({
        recognize: () =>
          new Promise((resolve) => {
            resolveRecognize = resolve;
          }),
        terminate: terminateMock,
      }),
    });

    const firstTask = recognizeImageText({
      image: new Blob(['1'], { type: 'image/jpeg' }),
      isOnline: true,
      loadTesseract: loader,
    });

    await expect(
      recognizeImageText({
        image: new Blob(['2'], { type: 'image/jpeg' }),
        isOnline: true,
        loadTesseract: loader,
      }),
    ).rejects.toThrow('уже выполняется');

    resolveRecognize({ data: { text: 'Готово' } });
    await expect(firstTask).resolves.toBe('Готово');
    expect(terminateMock).toHaveBeenCalledTimes(1);

    // Error path still calls terminate()
    const errorTerminate = vi.fn().mockResolvedValue(undefined);
    const failingLoader: TesseractLoader = async () => ({
      createWorker: async () => ({
        recognize: async () => {
          throw new Error('WASM crash');
        },
        terminate: errorTerminate,
      }),
    });

    await expect(
      recognizeImageText({
        image: new Blob(['3'], { type: 'image/jpeg' }),
        isOnline: true,
        loadTesseract: failingLoader,
      }),
    ).rejects.toThrow('WASM crash');
    expect(errorTerminate).toHaveBeenCalledTimes(1);
    expect(isOcrRunning()).toBe(false);
  });

  it('supports cancellation via AbortSignal and terminates worker cleanly', async () => {
    const terminateMock = vi.fn().mockResolvedValue(undefined);
    const controller = new AbortController();

    const loader: TesseractLoader = async () => ({
      createWorker: async () => ({
        recognize: () =>
          new Promise(() => {
            // Never resolves; cancelled via AbortController
          }),
        terminate: terminateMock,
      }),
    });

    const task = recognizeImageText({
      image: new Blob(['img'], { type: 'image/jpeg' }),
      isOnline: true,
      signal: controller.signal,
      loadTesseract: loader,
    });

    // Wait a tick until worker is created, then abort
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();

    await expect(task).rejects.toMatchObject({ name: 'AbortError' });
    expect(terminateMock).toHaveBeenCalled();
    expect(isOcrRunning()).toBe(false);
  });

  it('requires internet on first run, then allows offline recognition after preload', async () => {
    const loader: TesseractLoader = async () => ({
      createWorker: async () => ({
        recognize: async () => ({ data: { text: 'Офлайн текст' } }),
        terminate: async () => undefined,
      }),
    });

    await expect(
      recognizeImageText({
        image: new Blob(['img'], { type: 'image/jpeg' }),
        isOnline: false,
        loadTesseract: loader,
      }),
    ).rejects.toThrow(OCR_OFFLINE_MODEL_MISSING_MESSAGE);

    await preloadOcrModel({
      isOnline: true,
      loadTesseract: loader,
    });
    expect(loadOcrModelCachedAt()).not.toBeNull();

    await expect(
      recognizeImageText({
        image: new Blob(['img'], { type: 'image/jpeg' }),
        isOnline: false,
        loadTesseract: loader,
      }),
    ).resolves.toBe('Офлайн текст');
  });

  it('integrates OCR output with mergeOcrText and autoTagger respecting dismissedTags', () => {
    const merged = mergeOcrText('Скан с объекта', 'Оплата чек 500 руб');
    const settings = getDefaultAutoTagSettings();

    const tags = computeNoteTags({
      type: 'photo',
      content: merged,
      settings,
    });
    expect(tags).toEqual(['скан', 'чек']);

    const tagsWithDismissed = computeNoteTags({
      type: 'photo',
      content: merged,
      settings,
      dismissedTags: ['чек'],
    });
    expect(tagsWithDismissed).toEqual(['скан']);
  });
});
