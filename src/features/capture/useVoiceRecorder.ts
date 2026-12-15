import { useCallback, useEffect, useRef, useState } from 'react';
import { createVoiceNote } from '../../db/notesRepository';
import {
  createMediaRecorderOptions,
  getMicrophoneErrorMessage,
  selectSupportedAudioMimeType,
  stopMediaStream,
} from '../../utils/audioRecorder';
import {
  computeNoteTags,
  type AutoTagSettings,
} from '../../utils/autoTagger';

export type VoiceRecorderStatus =
  | 'idle'
  | 'requesting'
  | 'recording'
  | 'saving'
  | 'error';

export function useVoiceRecorder(autoTagSettings: AutoTagSettings) {
  const [status, setStatus] = useState<VoiceRecorderStatus>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const mimeTypeRef = useRef<string>('audio/mp4');
  const timerRef = useRef<number | null>(null);
  const elapsedRef = useRef<number>(0);
  const cancelledRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseMedia = useCallback(() => {
    clearTimer();
    const recorder = recorderRef.current;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onerror = null;
      recorder.onstop = null;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // Ignore stop errors during cleanup
        }
      }
      recorderRef.current = null;
    }
    stopMediaStream(streamRef.current);
    streamRef.current = null;
  }, [clearTimer]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      cancelledRef.current = true;
      releaseMedia();
    };
  }, [releaseMedia]);

  const startRecording = useCallback(() => {
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setStatus('error');
      setErrorMessage('Запись аудио не поддерживается в этом браузере.');
      return;
    }

    releaseMedia();
    cancelledRef.current = false;
    chunksRef.current = [];
    elapsedRef.current = 0;
    setElapsedSec(0);
    setErrorMessage(null);
    setStatus('requesting');

    // Request directly inside the click handler to preserve the iOS Safari user gesture
    void navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((stream) => {
        if (cancelledRef.current || !mountedRef.current) {
          stopMediaStream(stream);
          return;
        }

        const selectedMimeType = selectSupportedAudioMimeType();
        const options = createMediaRecorderOptions(selectedMimeType);
        const recorder = new MediaRecorder(stream, options);

        streamRef.current = stream;
        recorderRef.current = recorder;
        mimeTypeRef.current =
          selectedMimeType ?? (recorder.mimeType || 'audio/mp4');

        recorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            chunksRef.current.push(event.data);
          }
        };

        recorder.onerror = () => {
          if (!mountedRef.current || cancelledRef.current) {
            return;
          }
          releaseMedia();
          setStatus('error');
          setErrorMessage('Во время записи звука произошла ошибка.');
        };

        recorder.start();
        setStatus('recording');

        const startedAt = Date.now();
        timerRef.current = window.setInterval(() => {
          const nextSeconds = Math.floor((Date.now() - startedAt) / 1000);
          elapsedRef.current = nextSeconds;
          if (mountedRef.current) {
            setElapsedSec(nextSeconds);
          }
        }, 250);
      })
      .catch((error: unknown) => {
        if (cancelledRef.current || !mountedRef.current) {
          return;
        }
        releaseMedia();
        setStatus('error');
        setErrorMessage(getMicrophoneErrorMessage(error));
      });
  }, [releaseMedia]);

  const cancelRecording = useCallback(() => {
    cancelledRef.current = true;
    releaseMedia();
    chunksRef.current = [];
    elapsedRef.current = 0;
    setElapsedSec(0);
    setErrorMessage(null);
    setStatus('idle');
  }, [releaseMedia]);

  const saveRecording = useCallback(
    async (caption: string) => {
      const recorder = recorderRef.current;
      if (!recorder || status !== 'recording') {
        return;
      }

      clearTimer();
      setStatus('saving');

      const durationSec = Math.max(1, elapsedRef.current);

      try {
        if (recorder.state !== 'inactive') {
          await new Promise<void>((resolve) => {
            const handleStop = () => resolve();
            recorder.addEventListener('stop', handleStop, { once: true });
            recorder.stop();
          });
        }
      } finally {
        stopMediaStream(streamRef.current);
        streamRef.current = null;
        recorderRef.current = null;
      }

      if (cancelledRef.current || !mountedRef.current) {
        return;
      }

      const finalMimeType =
        recorder.mimeType || mimeTypeRef.current || 'audio/mp4';
      const blob = new Blob(chunksRef.current, { type: finalMimeType });
      chunksRef.current = [];

      if (blob.size === 0) {
        setStatus('error');
        setErrorMessage('Аудиозапись получилась пустой. Попробуйте ещё раз.');
        return;
      }

      try {
        const trimmedCaption = caption.trim();
        const tags = computeNoteTags({
          type: 'voice',
          content: trimmedCaption,
          settings: autoTagSettings,
        });
        await createVoiceNote({
          content: trimmedCaption,
          tags,
          blob,
          mimeType: blob.type || finalMimeType,
          durationSec,
        });
        if (mountedRef.current) {
          elapsedRef.current = 0;
          setElapsedSec(0);
          setStatus('idle');
        }
      } catch {
        if (mountedRef.current) {
          setStatus('error');
          setErrorMessage('Не удалось сохранить голосовую заметку.');
        }
      }
    },
    [autoTagSettings, clearTimer, status],
  );

  return {
    status,
    elapsedSec,
    errorMessage,
    startRecording,
    cancelRecording,
    saveRecording,
  };
}

export type VoiceRecorderController = ReturnType<typeof useVoiceRecorder>;
