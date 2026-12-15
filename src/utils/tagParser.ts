const URL_PATTERN = /(?:https?:\/\/|www\.)\S+/gi;
const HEX_COLOR_PATTERN = /^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const HASHTAG_PATTERN = /(^|[\s([{"'«„,;:])#([\p{L}\p{N}_-]+)/gu;
const HAS_ALNUM_PATTERN = /[\p{L}\p{N}]/u;

export function stripUrls(text: string): string {
  return text.replace(URL_PATTERN, ' ');
}

export function isHexColor(value: string): boolean {
  return HEX_COLOR_PATTERN.test(value);
}

export function normalizeTag(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^#+/, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();

  if (!cleaned || !HAS_ALNUM_PATTERN.test(cleaned)) {
    return '';
  }

  return cleaned;
}

export function extractHashtags(text: string): string[] {
  if (!text) {
    return [];
  }

  const sanitized = stripUrls(text);
  const tags: string[] = [];
  const seen = new Set<string>();

  for (const match of sanitized.matchAll(HASHTAG_PATTERN)) {
    const rawCandidate = match[2];
    const normalized = rawCandidate.replace(/-+$/g, '').toLowerCase();

    if (!normalized || !HAS_ALNUM_PATTERN.test(normalized)) {
      continue;
    }

    if (isHexColor(normalized)) {
      continue;
    }

    if (!seen.has(normalized)) {
      seen.add(normalized);
      tags.push(normalized);
    }
  }

  return tags;
}
