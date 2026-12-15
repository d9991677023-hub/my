export function cleanOcrText(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function mergeOcrText(existingContent: string, ocrText: string): string {
  const cleanedExisting = existingContent.trim();
  const cleanedOcr = cleanOcrText(ocrText);

  if (!cleanedOcr) {
    return cleanedExisting;
  }

  if (!cleanedExisting) {
    return cleanedOcr;
  }

  return `${cleanedExisting}\n\n---\n${cleanedOcr}`;
}
