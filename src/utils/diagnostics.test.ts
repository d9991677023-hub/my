import { afterEach, describe, expect, it, vi } from 'vitest';
import { detectDisplayMode, formatBytes } from './diagnostics';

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
