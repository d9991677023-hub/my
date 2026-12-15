import { describe, expect, it } from 'vitest';
import type { Note } from '../types/note';
import {
  collectTagsByFrequency,
  filterNotes,
} from './filterNotes';

function makeNote(overrides: Partial<Note> & { id: string }): Note {
  return {
    type: 'text',
    content: '',
    tags: [],
    pinned: false,
    createdAt: 1000,
    updatedAt: 1000,
    archived: false,
    ...overrides,
  };
}

describe('filterNotes', () => {
  const notes: Note[] = [
    makeNote({
      id: '1',
      type: 'text',
      content: 'Купить плитку для ванной',
      tags: ['покупки', 'ремонт'],
      pinned: false,
      createdAt: 1000,
    }),
    makeNote({
      id: '2',
      type: 'photo',
      content: 'Чек за плитку',
      tags: ['скан', 'чек', 'ремонт'],
      pinned: true,
      createdAt: 500,
    }),
    makeNote({
      id: '3',
      type: 'voice',
      content: 'Идея по ремонту',
      tags: ['голос', 'идея', 'ремонт'],
      pinned: false,
      createdAt: 3000,
    }),
    makeNote({
      id: '4',
      type: 'text',
      content: 'Архивная заметка',
      tags: ['ремонт'],
      pinned: true,
      archived: true,
      createdAt: 9000,
    }),
  ];

  it('sorts pinned notes first and then by createdAt descending, excluding archived', () => {
    const result = filterNotes(notes, {
      searchQuery: '',
      typeFilter: 'all',
      selectedTags: [],
    });

    expect(result.map((n) => n.id)).toEqual(['2', '3', '1']);
  });

  it('filters by combined search query (content + tags), typeFilter, and AND tags', () => {
    // Search matches tag without content match
    expect(
      filterNotes(notes, {
        searchQuery: '#чек',
        typeFilter: 'all',
        selectedTags: [],
      }).map((n) => n.id),
    ).toEqual(['2']);

    // AND logic across multiple tags + type filter
    expect(
      filterNotes(notes, {
        searchQuery: 'плитк',
        typeFilter: 'photo',
        selectedTags: ['скан', 'ремонт'],
      }).map((n) => n.id),
    ).toEqual(['2']);

    expect(
      filterNotes(notes, {
        searchQuery: '',
        typeFilter: 'all',
        selectedTags: ['ремонт', 'идея'],
      }).map((n) => n.id),
    ).toEqual(['3']);
  });

  it('collects non-archived tags sorted by frequency descending', () => {
    const freq = collectTagsByFrequency(notes);
    expect(freq[0]).toEqual({ tag: 'ремонт', count: 3 });
  });
});
