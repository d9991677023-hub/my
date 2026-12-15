import { useLiveQuery } from 'dexie-react-hooks';
import { getActiveNotesWithAttachments } from '../../db/notesRepository';

export function useNotes(searchQuery: string) {
  const items = useLiveQuery(
    () => getActiveNotesWithAttachments(searchQuery),
    [searchQuery],
  );

  return {
    items: items ?? [],
    isLoading: items === undefined,
  };
}
