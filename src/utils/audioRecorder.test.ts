import { describe, expect, it, vi } from 'vitest';
import {
  createMediaRecorderOptions,
  formatDuration,
  getMicrophoneErrorMessage,
  selectSupportedAudioMimeType,
  stopMediaStream,
} from './audioRecorder';

describe('selectSupportedAudioMimeType', () => {
  it('prefers audio/mp4 over webm for iOS Safari compatibility', () => {
    const mime = selectSupportedAudioMimeType(
      (type) => type === 'audio/mp4' || type === 'audio/webm',
    );
    expect(mime).toBe('audio/mp4');
  });

  it('falls back through priority list to mp4a codec and aac', () => {
    expect(
      selectSupportedAudioMimeType(
        (type) => type === 'audio/mp4;codecs=mp4a.40.2' || type === 'audio/webm',
      ),
    ).toBe('audio/mp4;codecs=mp4a.40.2');

    expect(
      selectSupportedAudioMimeType(
        (type) => type === 'audio/aac' || type === 'audio/webm',
      ),
    ).toBe('audio/aac');
  });

  it('selects webm opus on Chrome when mp4/aac are unsupported', () => {
    const mime = selectSupportedAudioMimeType(
      (type) => type === 'audio/webm;codecs=opus' || type === 'audio/webm',
    );
    expect(mime).toBe('audio/webm;codecs=opus');
  });

  it('returns undefined when no candidate is supported', () => {
    const mime = selectSupportedAudioMimeType(() => false);
    expect(mime).toBeUndefined();
    expect(createMediaRecorderOptions(mime)).toEqual({});
    expect(createMediaRecorderOptions('audio/mp4')).toEqual({
      mimeType: 'audio/mp4',
    });
  });
});

describe('audioRecorder helpers', () => {
  it('formats duration as MM:SS', () => {
    expect(formatDuration(0)).toBe('00:00');
    expect(formatDuration(9)).toBe('00:09');
    expect(formatDuration(65)).toBe('01:05');
    expect(formatDuration(-3)).toBe('00:00');
  });

  it('stops all tracks on media stream', () => {
    const stopA = vi.fn();
    const stopB = vi.fn();
    const stream = {
      getTracks: () => [{ stop: stopA }, { stop: stopB }],
    } as unknown as MediaStream;

    stopMediaStream(stream);
    expect(stopA).toHaveBeenCalledTimes(1);
    expect(stopB).toHaveBeenCalledTimes(1);
  });

  it('returns clear Russian error messages for microphone errors', () => {
    const denied = new DOMException('Denied', 'NotAllowedError');
    expect(getMicrophoneErrorMessage(denied)).toContain('запрещён');
  });
});
