import { useCallback, useState } from 'react';
import { generateId } from '../../db/notesRepository';
import {
  loadAutoTagSettings,
  resetAutoTagSettings,
  saveAutoTagSettings,
  type AutoTagSettings,
} from '../../utils/autoTagger';
import { normalizeTag } from '../../utils/tagParser';

export function useAutoTagSettings() {
  const [settings, setSettings] = useState<AutoTagSettings>(() =>
    loadAutoTagSettings(),
  );

  const updateSettings = useCallback(
    (updater: (prev: AutoTagSettings) => AutoTagSettings) => {
      setSettings((prev) => {
        const next = updater(prev);
        saveAutoTagSettings(next);
        return next;
      });
    },
    [],
  );

  const setEnabled = useCallback(
    (enabled: boolean) => {
      updateSettings((prev) => ({ ...prev, enabled }));
    },
    [updateSettings],
  );

  const addRule = useCallback(
    (rawKeyword: string, rawTag: string): boolean => {
      const keyword = rawKeyword.trim().toLowerCase();
      const tag = normalizeTag(rawTag);

      if (!keyword || !tag) {
        return false;
      }

      updateSettings((prev) => {
        const alreadyExists = prev.rules.some(
          (rule) =>
            rule.keyword.toLowerCase() === keyword && rule.tag === tag,
        );
        if (alreadyExists) {
          return prev;
        }
        return {
          ...prev,
          rules: [
            { id: `custom-${generateId()}`, keyword, tag },
            ...prev.rules,
          ],
        };
      });
      return true;
    },
    [updateSettings],
  );

  const removeRule = useCallback(
    (id: string) => {
      updateSettings((prev) => ({
        ...prev,
        rules: prev.rules.filter((rule) => rule.id !== id),
      }));
    },
    [updateSettings],
  );

  const resetDefaults = useCallback(() => {
    const defaults = resetAutoTagSettings();
    setSettings(defaults);
  }, []);

  return {
    settings,
    setEnabled,
    addRule,
    removeRule,
    resetDefaults,
  };
}

export type AutoTagSettingsController = ReturnType<typeof useAutoTagSettings>;
