import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  loadThemeMode,
  saveThemeMode,
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
} from './theme';

describe('theme', () => {
  let metaTag: HTMLMetaElement;

  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    metaTag = document.createElement('meta');
    metaTag.name = 'theme-color';
    metaTag.content = THEME_COLOR_DARK;
    document.head.appendChild(metaTag);
  });

  afterEach(() => {
    metaTag.remove();
    vi.unstubAllGlobals();
  });

  it('defaults to system and persists theme mode in localStorage', () => {
    expect(loadThemeMode()).toBe('system');
    saveThemeMode('dark');
    expect(loadThemeMode()).toBe('dark');
    saveThemeMode('light');
    expect(loadThemeMode()).toBe('light');
  });

  it('applies dark and light modes to html class and theme-color meta tag', () => {
    expect(applyTheme('dark')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(metaTag.getAttribute('content')).toBe(THEME_COLOR_DARK);

    expect(applyTheme('light')).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(metaTag.getAttribute('content')).toBe(THEME_COLOR_LIGHT);
  });

  it('follows prefers-color-scheme when set to system', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: true } as MediaQueryList),
    );
    expect(applyTheme('system')).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockReturnValue({ matches: false } as MediaQueryList),
    );
    expect(applyTheme('system')).toBe(false);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
