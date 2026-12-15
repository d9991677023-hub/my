import { useCallback, useEffect, useRef, useState } from 'react';
import { db } from '../../db/database';
import { updateNote } from '../../db/notesRepository';
import {
  computeNoteTags,
  type AutoTagSettings,
} from '../../utils/autoTagger';
import { isAbortError } from '../../utils/fileDelivery';
import { cleanOcrText, mergeOcrText } from '../../utils/ocrMerge';
import {
  recognizeImageText,
  type OcrProgress,
} from '../../utils/ocrService';

export interface RunNoteOcrResult {
  status: 'updated' | 'empty' | 'aborted' | 'error';
  mergedContent?: string;
  errorMessage?: string;
}

export function useNoteOcr(options: {
  isOnline: boolean;
  autoTagSettings: AutoTagSettings;
}) {
  const { isOnline, autoTagSettings } = options;
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
    };
  }, []);

  const cancelOcr = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    if (mountedRef.current) {
      setActiveNoteId(null);
      setProgress(null);
    }
  }, []);

  const recognizeNote = useCallback(
    async (noteId: string, imageBlob: Blob): Promise<RunNoteOcrResult> => {
      if (abortControllerRef.current) {
        return {
          status: 'error',
          errorMessage: 'Распознавание текста уже выполняется.',
        };
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      if (mountedRef.current) {
        setActiveNoteId(noteId);
        setProgress({ status: 'Загрузка движка OCR…', percent: 0 });
      }

      try {
        const rawText = await recognizeImageText({
          image: imageBlob,
          isOnline,
          signal: controller.signal,
          onProgress: (nextProgress) => {
            if (mountedRef.current && !controller.signal.aborted) {
              setProgress(nextProgress);
            }
          },
        });

        const cleaned = cleanOcrText(rawText);
        if (!cleaned) {
          return { status: 'empty' };
        }

        const latestNote = await db.notes.get(noteId);
        if (!latestNote) {
          return { status: 'aborted' };
        }

        const mergedContent = mergeOcrText(latestNote.content, cleaned);
        const nextTags = computeNoteTags({
          type: latestNote.type,
          content: mergedContent,
          settings: autoTagSettings,
          dismissedTags: latestNote.dismissedTags,
        });

        await updateNote(noteId, {
          content: mergedContent,
          tags: nextTags,
        });

        return {
          status: 'updated',
          mergedContent,
        };
      } catch (error) {
        if (isAbortError(error)) {
          return { status: 'aborted' };
        }
        return {
          status: 'error',
          errorMessage:
            error instanceof Error
              ? error.message
              : 'Не удалось распознать текст на изображении.',
        };
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        if (mountedRef.current) {
          setActiveNoteId(null);
          setProgress(null);
        }
      }
    },
    [autoTagSettings, isOnline],
  );

  return {
    activeNoteId,
    isRunning: activeNoteId !== null,
    progress,
    recognizeNote,
    cancelOcr,
  };
}

export type NoteOcrController = ReturnType<typeof useNoteOcr>;
