import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  checkNetworkReachability,
  detectDisplayMode,
  formatBytes,
} from './diagnostics';

describe('formatBytes', () => {
  it('formats null and negative values as dash', () => {
    expect(formatBytes(null)).toBe('—');
    expect(formatBytes(-5)).toBe('—');
  });

  it('formats bytes, kilobytes, and megabytes in Russian units', () => {
    expect(formatBytes(512)).toBe('512 Б');
    expect(formatBytes(2048)).toBe('2.0 КБ');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 МБ');
  });
});

describe('detectDisplayMode', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns browser when neither matchMedia nor navigator.standalone is set', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false } as MediaQueryList),
    );
    expect(detectDisplayMode()).toBe('browser');
  });

  it('returns standalone when display-mode media query matches', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: true } as MediaQueryList),
    );
    expect(detectDisplayMode()).toBe('standalone');
  });
});

describe('checkNetworkReachability', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('returns true when HEAD ./manifest.webmanifest succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true } as Response);
    vi.stubGlobal('fetch', fetchMock);

    await expect(checkNetworkReachability(2000)).resolves.toBe(true);
    expect(fetchMock).toHaveBeenCalledWith('./manifest.webmanifest', {
      method: 'HEAD',
      cache: 'no-store',
      signal: expect.any(AbortSignal),
    });
  });

  it('returns false when response is not ok or fetch rejects', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, status: 503 } as Response),
    );
    await expect(checkNetworkReachability(2000)).resolves.toBe(false);

    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline')));
    await expect(checkNetworkReachability(2000)).resolves.toBe(false);
  });

  it('aborts request and returns false on timeout', async () => {
    vi.useFakeTimers();

    const fetchMock = vi.fn((_url: string, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('Aborted', 'AbortError'));
        });
      });
    });
    vi.stubGlobal('fetch', fetchMock);

    const promise = checkNetworkReachability(2000);
    await vi.advanceTimersByTimeAsync(2000);
    await expect(promise).resolves.toBe(false);
  });
});
