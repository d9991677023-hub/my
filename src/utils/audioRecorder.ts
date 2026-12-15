export const AUDIO_MIME_CANDIDATES = [
  'audio/mp4',
  'audio/mp4;codecs=mp4a.40.2',
  'audio/aac',
  'audio/webm;codecs=opus',
  'audio/webm',
] as const;

export function selectSupportedAudioMimeType(
  isTypeSupported?: (mimeType: string) => boolean,
): string | undefined {
  const checker =
    isTypeSupported ??
    (typeof MediaRecorder !== 'undefined' &&
    typeof MediaRecorder.isTypeSupported === 'function'
      ? (mimeType: string) => MediaRecorder.isTypeSupported(mimeType)
      : undefined);

  if (!checker) {
    return undefined;
  }

  for (const candidate of AUDIO_MIME_CANDIDATES) {
    try {
      if (checker(candidate)) {
        return candidate;
      }
    } catch {
      // Ignore browser-specific errors on unknown codec strings
    }
  }

  return undefined;
}

export function createMediaRecorderOptions(
  mimeType?: string,
): MediaRecorderOptions {
  return mimeType ? { mimeType } : {};
}

export function formatDuration(seconds: number): string {
  const safeSeconds =
    Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

export function getMicrophoneErrorMessage(error: unknown): string {
  const name =
    error && typeof error === 'object' && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Доступ к микрофону запрещён. Разрешите доступ в настройках браузера или Safari.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Микрофон не найден на этом устройстве.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Микрофон занят другим приложением или недоступен.';
  }
  if (name === 'NotSupportedError') {
    return 'Запись аудио не поддерживается в текущем режиме браузера.';
  }
  return 'Не удалось включить запись с микрофона.';
}
