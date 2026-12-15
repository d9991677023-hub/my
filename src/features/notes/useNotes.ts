import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { getActiveNotesWithAttachments } from '../../db/notesRepository';
import {
  collectTagsByFrequency,
  filterNoteItems,
  type NotesFilterOptions,
} from '../../utils/filterNotes';

export function useNotes(filterOptions: NotesFilterOptions) {
  const allItems = useLiveQuery(() => getActiveNotesWithAttachments(), []);

  const availableTags = useMemo(() => {
    if (!allItems) {
      return [];
    }
    return collectTagsByFrequency(allItems.map((item) => item.note));
  }, [allItems]);

  const items = useMemo(() => {
    if (!allItems) {
      return [];
    }
    return filterNoteItems(allItems, filterOptions);
  }, [
    allItems,
    filterOptions.searchQuery,
    filterOptions.typeFilter,
    filterOptions.selectedTags,
  ]);

  return {
    items,
    totalNotesCount: allItems?.length ?? 0,
    availableTags,
    isLoading: allItems === undefined,
  };
}
