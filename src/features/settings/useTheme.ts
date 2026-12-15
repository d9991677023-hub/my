import { useCallback, useEffect, useState } from 'react';
import {
  applyTheme,
  loadThemeMode,
  saveThemeMode,
  type ThemeMode,
} from '../../utils/theme';

export function useTheme() {
  const [theme, setThemeState] = useState<ThemeMode>(() => loadThemeMode());

  useEffect(() => {
    applyTheme(theme);

    if (
      theme !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      applyTheme('system');
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
    } else if (typeof mediaQuery.addListener === 'function') {
      mediaQuery.addListener(handleChange);
    }

    return () => {
      if (typeof mediaQuery.removeEventListener === 'function') {
        mediaQuery.removeEventListener('change', handleChange);
      } else if (typeof mediaQuery.removeListener === 'function') {
        mediaQuery.removeListener(handleChange);
      }
    };
  }, [theme]);

  const setTheme = useCallback((mode: ThemeMode) => {
    saveThemeMode(mode);
    setThemeState(mode);
    applyTheme(mode);
  }, []);

  return {
    theme,
    setTheme,
  };
}
