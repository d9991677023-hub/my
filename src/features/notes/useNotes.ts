import { useLiveQuery } from 'dexie-react-hooks';
import { getActiveNotes } from '../../db/notesRepository';

export function useNotes(searchQuery: string) {
  const notes = useLiveQuery(() => getActiveNotes(searchQuery), [searchQuery]);

  return {
    notes: notes ?? [],
    isLoading: notes === undefined,
  };
}
