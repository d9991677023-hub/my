import { describe, expect, it } from 'vitest';
import { cleanOcrText, mergeOcrText } from './ocrMerge';

describe('ocrMerge', () => {
  it('cleans extra blank lines and trailing spaces from OCR output', () => {
    expect(
      cleanOcrText('  Первая строка   \r\n\r\n\r\n\r\nВторая строка\t \n  '),
    ).toBe('Первая строка\n\nВторая строка');
  });

  it('sets recognized text directly when existing note content is empty', () => {
    expect(mergeOcrText('   ', '  Чек №123\nСумма 500 руб  ')).toBe(
      'Чек №123\nСумма 500 руб',
    );
  });

  it('appends recognized text with separator when manual caption already exists', () => {
    expect(
      mergeOcrText('Авансовый отчёт', 'ООО Ромашка\nИтого 1500 ₽'),
    ).toBe('Авансовый отчёт\n\n---\nООО Ромашка\nИтого 1500 ₽');
  });

  it('keeps existing content untouched when OCR output is empty', () => {
    expect(mergeOcrText('Моя подпись', '   \n\t  ')).toBe('Моя подпись');
    expect(mergeOcrText('', '   ')).toBe('');
  });
});
