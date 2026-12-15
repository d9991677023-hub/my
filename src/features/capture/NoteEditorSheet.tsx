import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  createNote,
  deleteNote,
  generateId,
  updateNote,
} from '../../db/notesRepository';
import type { Attachment, Note, NoteType } from '../../types/note';
import {
  computeNoteTagDetails,
  type AutoTagSettings,
} from '../../utils/autoTagger';
import { copyTextToClipboard, shareSingleNote } from '../../utils/fileDelivery';
import { formatNoteDate } from '../../utils/formatDate';
import { serializeNoteToMarkdown } from '../../utils/markdownExport';
import type { NoteOcrController } from '../ocr/useNoteOcr';

interface NoteEditorSheetProps {
  open: boolean;
  note: Note | null;
  attachment?: Attachment | null;
  autoTagSettings: AutoTagSettings;
  ocrController: NoteOcrController;
  onClose: () => void;
  onDelete: (id: string) => Promise<void> | void;
  onNotify: (message: string) => void;
}

interface NoteEditorBodyProps {
  note: Note | null;
  attachment: Attachment | null;
  autoTagSettings: AutoTagSettings;
  ocrController: NoteOcrController;
  onClose: () => void;
  onDelete: (id: string) => Promise<void> | void;
  onNotify: (message: string) => void;
}

const AUTOSAVE_DEBOUNCE_MS = 300;

function NoteEditorBody({
  note,
  attachment,
  autoTagSettings,
  ocrController,
  onClose,
  onDelete,
  onNotify,
}: NoteEditorBodyProps) {
  const noteType: NoteType = note?.type ?? 'text';
  const allowsEmptyContent = noteType === 'photo' || noteType === 'voice';
  const initialContent = note?.content ?? '';
  const initialPinned = note?.pinned ?? false;
  const initialDismissed = note?.dismissedTags ?? [];

  const [text, setText] = useState<string>(initialContent);
  const [pinned, setPinned] = useState<boolean>(initialPinned);
  const [dismissedTags, setDismissedTags] = useState<string[]>(initialDismissed);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>(
    note ? 'saved' : 'idle',
  );
  const [canDelete, setCanDelete] = useState<boolean>(Boolean(note));
  const [ocrError, setOcrError] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const noteIdRef = useRef<string | null>(note?.id ?? null);
  const createdInSessionRef = useRef<boolean>(false);
  const lastSavedSignatureRef = useRef<string>(
    note
      ? JSON.stringify({
          content: initialContent,
          pinned: initialPinned,
          tags: note.tags,
          dismissedTags: initialDismissed,
        })
      : '',
  );
  const latestTextRef = useRef<string>(initialContent);
  const pinnedRef = useRef<boolean>(initialPinned);
  const dismissedTagsRef = useRef<string[]>(initialDismissed);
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

  const persistState = useCallback(
    (
      nextText: string,
      nextPinned: boolean,
      nextDismissed: string[],
      isClosing: boolean,
    ) => {
      if (isDeletingRef.current) {
        return saveQueueRef.current;
      }

      const hasContent = nextText.trim().length > 0;

      if (!hasContent && !allowsEmptyContent) {
        if (isClosing && createdInSessionRef.current && noteIdRef.current) {
          const idToRemove = noteIdRef.current;
          noteIdRef.current = null;
          createdInSessionRef.current = false;
          lastSavedSignatureRef.current = '';
          if (mountedRef.current) {
            setCanDelete(false);
          }
          saveQueueRef.current = saveQueueRef.current.then(async () => {
            await deleteNote(idToRemove);
          });
        }
        return saveQueueRef.current;
      }

      const valueToStore = allowsEmptyContent ? nextText.trim() : nextText;
      const computed = computeNoteTagDetails({
        type: noteType,
        content: valueToStore,
        settings: autoTagSettings,
        dismissedTags: nextDismissed,
      });

      const signature = JSON.stringify({
        content: valueToStore,
        pinned: nextPinned,
        tags: computed.tags,
        dismissedTags: nextDismissed,
      });

      if (signature === lastSavedSignatureRef.current) {
        return saveQueueRef.current;
      }

      if (!noteIdRef.current) {
        const newId = generateId();
        noteIdRef.current = newId;
        createdInSessionRef.current = true;
        lastSavedSignatureRef.current = signature;
        if (mountedRef.current) {
          setCanDelete(true);
          setSaveStatus('saving');
        }

        saveQueueRef.current = saveQueueRef.current
          .then(async () => {
            await createNote({
              id: newId,
              type: noteType,
              content: valueToStore,
              tags: computed.tags,
              dismissedTags: nextDismissed,
              pinned: nextPinned,
            });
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
      lastSavedSignatureRef.current = signature;
      if (mountedRef.current) {
        setSaveStatus('saving');
      }

      saveQueueRef.current = saveQueueRef.current
        .then(async () => {
          await updateNote(targetId, {
            content: valueToStore,
            tags: computed.tags,
            dismissedTags: nextDismissed,
            pinned: nextPinned,
          });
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
    [allowsEmptyContent, autoTagSettings, noteType],
  );

  const flushSave = useCallback(
    async (isClosing: boolean) => {
      clearDebounce();
      await persistState(
        latestTextRef.current,
        pinnedRef.current,
        dismissedTagsRef.current,
        isClosing,
      );
    },
    [clearDebounce, persistState],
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

  const scheduleDebouncedPersist = useCallback(
    (nextText: string, nextPinned: boolean, nextDismissed: string[]) => {
      clearDebounce();
      debounceTimerRef.current = window.setTimeout(() => {
        debounceTimerRef.current = null;
        void persistState(nextText, nextPinned, nextDismissed, false);
      }, AUTOSAVE_DEBOUNCE_MS);
    },
    [clearDebounce, persistState],
  );

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const nextText = event.target.value;
    latestTextRef.current = nextText;
    setText(nextText);
    setSaveStatus('idle');
    scheduleDebouncedPersist(
      nextText,
      pinnedRef.current,
      dismissedTagsRef.current,
    );
  };

  const handleTogglePin = () => {
    const nextPinned = !pinnedRef.current;
    pinnedRef.current = nextPinned;
    setPinned(nextPinned);
    if (noteIdRef.current) {
      clearDebounce();
      void persistState(
        latestTextRef.current,
        nextPinned,
        dismissedTagsRef.current,
        false,
      );
    }
  };

  const handleDismissAutoTag = (tag: string) => {
    if (dismissedTagsRef.current.includes(tag)) {
      return;
    }
    const nextDismissed = [...dismissedTagsRef.current, tag];
    dismissedTagsRef.current = nextDismissed;
    setDismissedTags(nextDismissed);
    if (noteIdRef.current) {
      clearDebounce();
      void persistState(
        latestTextRef.current,
        pinnedRef.current,
        nextDismissed,
        false,
      );
    }
  };

  const tagDetails = computeNoteTagDetails({
    type: noteType,
    content: allowsEmptyContent ? text.trim() : text,
    settings: autoTagSettings,
    dismissedTags,
  });
  const autoTagSet = new Set(tagDetails.autoTags);

  const buildSnapshotForExport = (): Note => {
    const now = Date.now();
    return {
      id: noteIdRef.current ?? note?.id ?? generateId(),
      type: noteType,
      content: allowsEmptyContent ? latestTextRef.current.trim() : latestTextRef.current,
      tags: tagDetails.tags,
      dismissedTags: dismissedTagsRef.current,
      pinned: pinnedRef.current,
      createdAt: note?.createdAt ?? now,
      updatedAt: now,
      archived: note?.archived ?? false,
    };
  };

  const canExport = allowsEmptyContent || text.trim().length > 0 || Boolean(attachment);

  const handleCopyMarkdown = async () => {
    if (!canExport) {
      return;
    }
    await flushSave(false);
    const markdown = serializeNoteToMarkdown(buildSnapshotForExport(), {
      attachment,
    });
    const copied = await copyTextToClipboard(markdown);
    onNotify(copied ? 'Скопировано' : 'Не удалось скопировать');
  };

  const handleShare = async () => {
    if (!canExport) {
      return;
    }
    await flushSave(false);
    const result = await shareSingleNote(buildSnapshotForExport(), attachment);
    if (result === 'copied') {
      onNotify('Скопировано');
    } else if (result === 'failed') {
      onNotify('Не удалось поделиться заметкой');
    }
  };

  const handleRunOcr = async () => {
    if (
      noteType !== 'photo' ||
      !attachment ||
      !noteIdRef.current ||
      ocrController.isRunning
    ) {
      return;
    }

    setOcrError(null);
    await flushSave(false);

    const result = await ocrController.recognizeNote(
      noteIdRef.current,
      attachment.blob,
    );

    if (!mountedRef.current) {
      return;
    }

    if (result.status === 'updated' && result.mergedContent !== undefined) {
      const merged = result.mergedContent;
      const mergedDetails = computeNoteTagDetails({
        type: noteType,
        content: merged,
        settings: autoTagSettings,
        dismissedTags: dismissedTagsRef.current,
      });
      latestTextRef.current = merged;
      lastSavedSignatureRef.current = JSON.stringify({
        content: merged,
        pinned: pinnedRef.current,
        tags: mergedDetails.tags,
        dismissedTags: dismissedTagsRef.current,
      });
      setText(merged);
      setSaveStatus('saved');
      onNotify('Текст распознан');
    } else if (result.status === 'empty') {
      onNotify('Текст на изображении не найден');
    } else if (result.status === 'error') {
      setOcrError(
        result.errorMessage ?? 'Не удалось распознать текст на изображении.',
      );
    }
  };

  const isCurrentNoteOcrRunning =
    Boolean(note?.id) && ocrController.activeNoteId === note?.id;

  const statusText =
    saveStatus === 'saving'
      ? 'Сохранение…'
      : saveStatus === 'saved'
        ? 'Сохранено'
        : allowsEmptyContent || text.trim().length > 0
          ? 'Автосохранение…'
          : 'Пустая заметка не сохраняется';

  const placeholder =
    noteType === 'photo'
      ? 'Подпись к фото…'
      : noteType === 'voice'
        ? 'Текстовая пометка (или диктовка с клавиатуры)…'
        : 'Начните писать заметку…';

  return (
    <div
      className="animate-fade-in fixed inset-0 z-40 flex items-end justify-center bg-slate-950/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="note-editor-title"
      onClick={handleClose}
    >
      <div
        className="animate-sheet-up flex h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:h-[78dvh] sm:rounded-3xl dark:border-slate-800 dark:bg-slate-900"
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
            <button
              type="button"
              onClick={handleTogglePin}
              aria-pressed={pinned}
              aria-label={pinned ? 'Открепить заметку' : 'Закрепить заметку'}
              title={pinned ? 'Открепить' : 'Закрепить'}
              className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition active:scale-[0.98] ${
                pinned
                  ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                  : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill={pinned ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth={1.8}
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M16.5 3.75V6l1.5 2.25v1.5h-4.5v6.75L12 19.5l-1.5-3V9.75H6v-1.5L7.5 6V3.75h9Z"
                />
              </svg>
            </button>

            {canDelete ? (
              <button
                type="button"
                onClick={() => void handleDelete()}
                aria-label="Удалить заметку"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-rose-600 transition hover:bg-rose-50 active:scale-[0.98] dark:text-rose-400 dark:hover:bg-rose-950/50"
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
              className="min-h-11 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition active:scale-[0.98] dark:bg-sky-500 dark:text-slate-950"
            >
              Готово
            </button>
          </div>
        </header>

        {tagDetails.tags.length > 0 ? (
          <div
            aria-label="Теги заметки"
            className="flex shrink-0 flex-wrap gap-1.5 border-b border-slate-200/70 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/50"
          >
            {tagDetails.tags.map((tag) => {
              const isAuto = autoTagSet.has(tag);
              return (
                <span
                  key={tag}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                    isAuto
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <span>#{tag}</span>
                  {isAuto ? (
                    <button
                      type="button"
                      onClick={() => handleDismissAutoTag(tag)}
                      aria-label={`Удалить тег #${tag}`}
                      className="-mr-1 inline-flex h-5 w-5 items-center justify-center rounded-full text-sky-700/80 transition hover:bg-sky-500/20 hover:text-sky-900 dark:text-sky-300/80 dark:hover:text-white"
                    >
                      ×
                    </button>
                  ) : null}
                </span>
              );
            })}
          </div>
        ) : null}

        {noteType === 'photo' && attachment ? (
          <div className="shrink-0 space-y-2 border-b border-slate-200/70 bg-slate-50/60 px-4 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
            {isCurrentNoteOcrRunning && ocrController.progress ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                    {ocrController.progress.status}{' '}
                    {ocrController.progress.percent}%
                  </span>
                  <button
                    type="button"
                    onClick={ocrController.cancelOcr}
                    className="min-h-11 shrink-0 rounded-lg px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    Отмена
                  </button>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-sky-500 transition-all"
                    style={{ width: `${Math.max(4, ocrController.progress.percent)}%` }}
                  />
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={ocrController.isRunning}
                onClick={() => void handleRunOcr()}
                className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 transition hover:bg-sky-100 active:scale-[0.98] disabled:opacity-50 dark:border-sky-800/60 dark:bg-sky-950/40 dark:text-sky-200 dark:hover:bg-sky-900/50"
              >
                Распознать текст
              </button>
            )}

            {ocrError ? (
              <p
                role="alert"
                className="rounded-xl bg-rose-50 px-3 py-2 text-xs leading-relaxed text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
              >
                {ocrError}
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="flex flex-1 flex-col p-4">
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

        <footer className="grid shrink-0 grid-cols-2 gap-2 border-t border-slate-200/80 px-4 pt-2.5 pb-[max(env(safe-area-inset-bottom),0.75rem)] dark:border-slate-800">
          <button
            type="button"
            disabled={!canExport}
            onClick={() => void handleCopyMarkdown()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Копировать Markdown
          </button>
          <button
            type="button"
            disabled={!canExport}
            onClick={() => void handleShare()}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Поделиться
          </button>
        </footer>
      </div>
    </div>
  );
}

export function NoteEditorSheet({
  open,
  note,
  attachment = null,
  autoTagSettings,
  ocrController,
  onClose,
  onDelete,
  onNotify,
}: NoteEditorSheetProps) {
  if (!open) {
    return null;
  }

  return (
    <NoteEditorBody
      key={note?.id ?? 'new'}
      note={note}
      attachment={attachment}
      autoTagSettings={autoTagSettings}
      ocrController={ocrController}
      onClose={onClose}
      onDelete={onDelete}
      onNotify={onNotify}
    />
  );
}
