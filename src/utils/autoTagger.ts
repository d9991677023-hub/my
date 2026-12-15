import type { NoteType } from '../types/note';
import { extractHashtags, normalizeTag, stripUrls } from './tagParser';

export interface AutoTagRule {
  id: string;
  keyword: string;
  tag: string;
}

export interface AutoTagSettings {
  enabled: boolean;
  rules: AutoTagRule[];
}

export const AUTO_TAG_SETTINGS_STORAGE_KEY = 'pocket-scanner:auto-tag-settings';

const URL_DETECTION_PATTERN = /https?:\/\/\S+/i;
const WORD_TOKEN_PATTERN = /[\p{L}\p{N}]+/gu;

const DEFAULT_RULE_TUPLES: ReadonlyArray<readonly [string, string]> = [
  ['чек', 'чек'],
  ['квитанц', 'чек'],
  ['оплат', 'чек'],
  ['руб', 'чек'],
  ['договор', 'документ'],
  ['акт', 'документ'],
  ['счет', 'документ'],
  ['накладн', 'документ'],
  ['смета', 'документ'],
  ['иде', 'идея'],
  ['мысл', 'идея'],
  ['задумк', 'идея'],
  ['задач', 'задача'],
  ['сделат', 'задача'],
  ['нужно', 'задача'],
  ['todo', 'задача'],
  ['купит', 'покупки'],
  ['список', 'покупки'],
  ['магаз', 'покупки'],
];

export function getDefaultAutoTagRules(): AutoTagRule[] {
  return DEFAULT_RULE_TUPLES.map(([keyword, tag], index) => ({
    id: `default-${index}-${keyword}`,
    keyword,
    tag,
  }));
}

export function getDefaultAutoTagSettings(): AutoTagSettings {
  return {
    enabled: true,
    rules: getDefaultAutoTagRules(),
  };
}

function normalizeMatchString(value: string): string {
  return value.trim().toLowerCase().replace(/ё/g, 'е');
}

export function hasUrl(text: string): boolean {
  return URL_DETECTION_PATTERN.test(text);
}

export function computeAutoTags(input: {
  type: NoteType;
  content: string;
  rules: AutoTagRule[];
}): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  const pushTag = (rawTag: string) => {
    const normalized = normalizeTag(rawTag);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      result.push(normalized);
    }
  };

  if (input.type === 'photo') {
    pushTag('скан');
  } else if (input.type === 'voice') {
    pushTag('голос');
  }

  if (hasUrl(input.content)) {
    pushTag('ссылка');
  }

  const textWithoutUrls = normalizeMatchString(stripUrls(input.content));
  const words = textWithoutUrls.match(WORD_TOKEN_PATTERN) ?? [];

  for (const rule of input.rules) {
    const keyword = normalizeMatchString(rule.keyword);
    const targetTag = normalizeTag(rule.tag);

    if (!keyword || !targetTag) {
      continue;
    }

    const matched = keyword.includes(' ')
      ? textWithoutUrls.includes(keyword)
      : words.some((word) => word.startsWith(keyword));

    if (matched) {
      pushTag(targetTag);
    }
  }

  return result;
}

export interface ComputedNoteTags {
  tags: string[];
  explicitTags: string[];
  autoTags: string[];
}

export function computeNoteTagDetails(input: {
  type: NoteType;
  content: string;
  settings: AutoTagSettings;
  dismissedTags?: string[];
}): ComputedNoteTags {
  const explicitTags = extractHashtags(input.content);
  const explicitSet = new Set(explicitTags);
  const dismissedSet = new Set(
    (input.dismissedTags ?? []).map(normalizeTag).filter(Boolean),
  );

  const rawAutoTags = input.settings.enabled
    ? computeAutoTags({
        type: input.type,
        content: input.content,
        rules: input.settings.rules,
      })
    : [];

  const autoTags = rawAutoTags.filter(
    (tag) => !explicitSet.has(tag) && !dismissedSet.has(tag),
  );

  return {
    tags: [...explicitTags, ...autoTags],
    explicitTags,
    autoTags,
  };
}

export function computeNoteTags(input: {
  type: NoteType;
  content: string;
  settings: AutoTagSettings;
  dismissedTags?: string[];
}): string[] {
  return computeNoteTagDetails(input).tags;
}

export function loadAutoTagSettings(): AutoTagSettings {
  const fallback = getDefaultAutoTagSettings();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(AUTO_TAG_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<AutoTagSettings>;
    const enabled =
      typeof parsed.enabled === 'boolean' ? parsed.enabled : fallback.enabled;

    const rules = Array.isArray(parsed.rules)
      ? parsed.rules
          .filter(
            (rule): rule is AutoTagRule =>
              Boolean(rule) &&
              typeof rule.id === 'string' &&
              typeof rule.keyword === 'string' &&
              typeof rule.tag === 'string',
          )
          .map((rule) => ({
            id: rule.id,
            keyword: rule.keyword.trim(),
            tag: normalizeTag(rule.tag),
          }))
          .filter((rule) => rule.keyword.length > 0 && rule.tag.length > 0)
      : fallback.rules;

    return { enabled, rules };
  } catch {
    return fallback;
  }
}

export function saveAutoTagSettings(settings: AutoTagSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) {
    return;
  }

  try {
    window.localStorage.setItem(
      AUTO_TAG_SETTINGS_STORAGE_KEY,
      JSON.stringify(settings),
    );
  } catch {
    // Ignore storage quota or private mode restrictions
  }
}

export function resetAutoTagSettings(): AutoTagSettings {
  const defaults = getDefaultAutoTagSettings();
  saveAutoTagSettings(defaults);
  return defaults;
}
