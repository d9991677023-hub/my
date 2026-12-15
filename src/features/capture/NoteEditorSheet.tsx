import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  createNote,
  deleteNote,
  generateId,
  updateNote,
} from '../../db/notesRepository';
import type { Note } from '../../types/note';
import { formatNoteDate } from '../../utils/formatDate';

interface NoteEditorSheetProps {
  open: boolean;
  note: Note | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void> | void;
}

interface NoteEditorBodyProps {
  note: Note | null;
  onClose: () => void;
  onDelete: (id: string) => Promise<void> | void;
}

const AUTOSAVE_DEBOUNCE_MS = 300;

function NoteEditorBody({ note, onClose, onDelete }: NoteEditorBodyProps) {
  const allowsEmptyContent = note?.type === 'photo' || note?.type === 'voice';
  const initialContent = note?.content ?? '';
  const [text, setText] = useState<string>(initialContent);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>(
    note ? 'saved' : 'idle',
  );
  const [canDelete, setCanDelete] = useState<boolean>(Boolean(note));

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const noteIdRef = useRef<string | null>(note?.id ?? null);
  const createdInSessionRef = useRef<boolean>(false);
  const lastSavedContentRef = useRef<string>(initialContent);
  const latestTextRef = useRef<string>(initialContent);
  const debounceTimerRef = useRef<number | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const isDeletingRef = useRef<boolean>(false);
  const isClosingRef = useRef<boolean>(false);
  const mountedRef = useRef<boolean>(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
  }, []);

  const persistText = useCallback(
    (nextText: string, isClosing: boolean) => {
      if (isDeletingRef.current) {
        return saveQueueRef.current;
      }

      const hasContent = nextText.trim().length > 0;

      if (!hasContent && !allowsEmptyContent) {
        if (isClosing && createdInSessionRef.current && noteIdRef.current) {
          const idToRemove = noteIdRef.current;
          noteIdRef.current = null;
          createdInSessionRef.current = false;
          lastSavedContentRef.current = '';
          if (mountedRef.current) {
            setCanDelete(false);
          }
          saveQueueRef.current = saveQueueRef.current.then(async () => {
            await deleteNote(idToRemove);
          });
        }
        return saveQueueRef.current;
      }

      if (nextText === lastSavedContentRef.current) {
        return saveQueueRef.current;
      }

      if (!noteIdRef.current) {
        const newId = generateId();
        noteIdRef.current = newId;
        createdInSessionRef.current = true;
        lastSavedContentRef.current = nextText;
        if (mountedRef.current) {
          setCanDelete(true);
          setSaveStatus('saving');
        }

        saveQueueRef.current = saveQueueRef.current
          .then(async () => {
            await createNote({ id: newId, content: nextText });
            if (mountedRef.current && !isDeletingRef.current) {
              setSaveStatus('saved');
            }
          })
          .catch(() => {
            if (mountedRef.current && !isDeletingRef.current) {
              setSaveStatus('idle');
            }
          });

        return saveQueueRef.current;
      }

      const targetId = noteIdRef.current;
      const valueToStore = allowsEmptyContent ? nextText.trim() : nextText;
      lastSavedContentRef.current = nextText;
      if (mountedRef.current) {
        setSaveStatus('saving');
      }

      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          await updateNote(targetId, { content: valueToStore });
          if (mountedRef.current && !isDeletingRef.current) {
            setSaveStatus('saved');
          }
        })
        .catch(() => {
          if (mountedRef.current && !isDeletingRef.current) {
            setSaveStatus('idle');
          }
        });

      return saveQueueRef.current;
    },
    [allowsEmptyContent],
  );

  const flushSave = useCallback(
    async (isClosing: boolean) => {
      clearDebounce();
      await persistText(latestTextRef.current, isClosing);
    },
    [clearDebounce, persistText],
  );

  const handleClose = useCallback(() => {
    if (isClosingRef.current) {
      return;
    }
    isClosingRef.current = true;
    void flushSave(true);
    onClose();
  }, [flushSave, onClose]);

  const handleDelete = useCallback(async () => {
    if (isClosingRef.current) {
      return;
    }
    isClosingRef.current = true;
    isDeletingRef.current = true;
    clearDebounce();
    await saveQueueRef.current;

    const targetId = noteIdRef.current;
    if (targetId) {
      await onDelete(targetId);
    }
    onClose();
  }, [clearDebounce, onClose, onDelete]);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) {
      return;
    }
    textarea.focus();
    const len = textarea.value.length;
    textarea.setSelectionRange(len, len);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleClose();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        void flushSave(false);
      }
    };

    const handlePageHide = () => {
      void flushSave(false);
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      clearDebounce();
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [clearDebounce, flushSave, handleClose]);

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = event.target.value;
    latestTextRef.current = nextText;
    setText(nextText);
    if (nextText === lastSavedContentRef.current && noteIdRef.current) {
      setSaveStatus('saved');
    } else {
      setSaveStatus('idle');
    }
    clearDebounce();

    debounceTimerRef.current = window.setTimeout(() => {
      debounceTimerRef.current = null;
      void persistText(nextText, false);
    }, AUTOSAVE_DEBOUNCE_MS);
  };

  const statusText =
    saveStatus === 'saving'
      ? 'Сохранение…'
      : saveStatus === 'saved'
        ? 'Сохранено'
        : allowsEmptyContent || text.trim().length > 0
          ? 'Автосохранение…'
          : 'Пустая заметка не сохраняется';

  const placeholder =
    note?.type === 'photo'
      ? 'Подпись к фото…'
      : note?.type === 'voice'
        ? 'Текстовая пометка (или диктовка с клавиатуры)…'
        : 'Начните писать заметку…';

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-editor-title"
      onClick={handleClose}
    >
      <div
        className="flex h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:h-[78dvh] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <h2
              id="note-editor-title"
              className="truncate text-base font-bold text-slate-900 dark:text-slate-50"
            >
              {note ? formatNoteDate(note.createdAt) : 'Новая заметка'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {statusText}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {canDelete ? (
              <button
                type="button"
                onClick={() => void handleDelete()}
                aria-label="Удалить заметку"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 active:scale-95 dark:text-rose-400 dark:hover:bg-rose-950/50"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  className="h-5 w-5"
                  aria-hidden="true"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
                  />
                </svg>
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleClose}
              className="min-h-11 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition active:scale-95 dark:bg-sky-500 dark:text-slate-950"
            >
              Готово
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col p-4 pb-[max(env(safe-area-inset-bottom),1rem)]">
          <label htmlFor="note-editor-textarea" className="sr-only">
            Текст заметки
          </label>
          <textarea
            id="note-editor-textarea"
            ref={textareaRef}
            autoFocus
            value={text}
            onChange={handleChange}
            placeholder={placeholder}
            className="w-full flex-1 resize-none bg-transparent text-base leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
          />
        </div>
      </div>
    </div>
  );
}

export function NoteEditorSheet({
  open,
  note,
  onClose,
  onDelete,
}: NoteEditorSheetProps) {
  if (!open) {
    return null;
  }

  return (
    <NoteEditorBody
      key={note?.id ?? 'new'}
      note={note}
      onClose={onClose}
      onDelete={onDelete}
    />
  );
}
