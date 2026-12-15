import { describe, expect, it } from 'vitest';
import { formatNoteDate } from './formatDate';

describe('formatNoteDate', () => {
  const now = new Date(2026, 11, 15, 18, 30).getTime();

  it('formats today timestamp', () => {
    const today = new Date(2026, 11, 15, 9, 5).getTime();
    expect(formatNoteDate(today, now)).toBe('Сегодня, 09:05');
  });

  it('formats yesterday timestamp', () => {
    const yesterday = new Date(2026, 11, 14, 21, 40).getTime();
    expect(formatNoteDate(yesterday, now)).toBe('Вчера, 21:40');
  });

  it('formats earlier date in the same year without year suffix', () => {
    const sameYear = new Date(2026, 4, 3, 14, 15).getTime();
    expect(formatNoteDate(sameYear, now)).toBe('3 май, 14:15');
  });

  it('formats date from another year with year', () => {
    const prevYear = new Date(2025, 0, 20, 8, 0).getTime();
    expect(formatNoteDate(prevYear, now)).toBe('20 янв 2025, 08:00');
  });
});
