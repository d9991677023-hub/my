import { describe, expect, it } from 'vitest';
import { extractHashtags, normalizeTag } from './tagParser';

describe('tagParser', () => {
  it('extracts Cyrillic, Latin, digits, underscores, and hyphens in lowercase without #', () => {
    expect(
      extractHashtags('План #Стройка, документ #Акт-1 и задача #todo_2'),
    ).toEqual(['стройка', 'акт-1', 'todo_2']);
  });

  it('strips surrounding punctuation and deduplicates tags', () => {
    expect(
      extractHashtags('(#Идея), #чек, #задача. Повтор #идея! (#Чек)'),
    ).toEqual(['идея', 'чек', 'задача']);
  });

  it('ignores URL hash fragments and HEX colors', () => {
    const text =
      'Смотри https://example.com/page#section и www.test.ru/doc#part1 цвет #fff и #0f172a но оставь #проект';
    expect(extractHashtags(text)).toEqual(['проект']);
  });

  it('ignores malformed or non-hashtag hashes like C# or bare #', () => {
    expect(extractHashtags('Язык C# и символ # или #--- и foo#bar')).toEqual(
      [],
    );
  });

  it('normalizes tag strings consistently', () => {
    expect(normalizeTag(' #Идея ')).toBe('идея');
    expect(normalizeTag('##Акт-1,')).toBe('акт-1');
    expect(normalizeTag('---')).toBe('');
  });
});
