import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { UndoToast } from './components/UndoToast';
import { UpdateBanner } from './components/UpdateBanner';
import {
  cleanupOrphanedAttachments,
  deleteNote,
  purgeNoteAttachments,
  restoreNote,
  updateNote,
} from './db/notesRepository';
import { CaptureBar } from './features/capture/CaptureBar';
import { NoteEditorSheet } from './features/capture/NoteEditorSheet';
import { PhotoPreviewSheet } from './features/capture/PhotoPreviewSheet';
import { useVoiceRecorder } from './features/capture/useVoiceRecorder';
import { VoiceRecorderSheet } from './features/capture/VoiceRecorderSheet';
import { DiagnosticsSheet } from './features/diagnostics/DiagnosticsSheet';
import { useDiagnostics } from './features/diagnostics/useDiagnostics';
import { NotesFeed } from './features/notes/NotesFeed';
import { PhotoLightbox } from './features/notes/PhotoLightbox';
import { useNotes } from './features/notes/useNotes';
import { useNoteOcr } from './features/ocr/useNoteOcr';
import { useAutoTagSettings } from './features/settings/useAutoTagSettings';
import { useTheme } from './features/settings/useTheme';
import type { Note, NoteWithAttachment } from './types/note';
import {
  isBackupOverdue,
  loadLastBackupAt,
  saveLastBackupAt,
} from './utils/backupStatus';
import { copyTextToClipboard, shareSingleNote } from './utils/fileDelivery';
import type { TypeFilter } from './utils/filterNotes';
import { serializeNoteToMarkdown } from './utils/markdownExport';

const UNDO_TIMEOUT_MS = 5000;
const INFO_TOAST_TIMEOUT_MS = 2500;

const TYPE_FILTER_OPTIONS: ReadonlyArray<{
  value: TypeFilter;
  label: string;
}> = [
  { value: 'all', label: 'Все' },
  { value: 'text', label: 'Текст' },
  { value: 'photo', label: 'Фото' },
  { value: 'voice', label: 'Голос' },
];

export function App() {
  const diagnostics = useDiagnostics();
  const autoTagController = useAutoTagSettings();
  const { theme, setTheme } = useTheme();
  const voiceRecorder = useVoiceRecorder(autoTagController.settings);
  const ocrController = useNoteOcr({
    isOnline: diagnostics.isOnline,
    autoTagSettings: autoTagController.settings,
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() =>
    loadLastBackupAt(),
  );

  const { items, totalNotesCount, availableTags, isLoading } = useNotes({
    searchQuery,
    typeFilter,
    selectedTags,
  });

  const [editorState, setEditorState] = useState<{
    open: boolean;
    note: Note | null;
  }>({ open: false, note: null });

  const [pendingPhotoFile, setPendingPhotoFile] = useState<File | null>(null);
  const [lightboxNoteId, setLightboxNoteId] = useState<string | null>(null);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [deletedNote, setDeletedNote] = useState<Note | null>(null);
  const [infoToast, setInfoToast] = useState<string | null>(null);

  const deletedNoteRef = useRef<Note | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const infoTimerRef = useRef<number | null>(null);

  const clearUndoTimer = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const clearInfoTimer = useCallback(() => {
    if (infoTimerRef.current !== null) {
      window.clearTimeout(infoTimerRef.current);
      infoTimerRef.current = null;
    }
  }, []);

  const showInfoToast = useCallback(
    (message: string) => {
      clearInfoTimer();
      setInfoToast(message);
      infoTimerRef.current = window.setTimeout(() => {
        infoTimerRef.current = null;
        setInfoToast(null);
      }, INFO_TOAST_TIMEOUT_MS);
    },
    [clearInfoTimer],
  );

  useEffect(() => {
    void cleanupOrphanedAttachments();
  }, []);

  useEffect(() => {
    return () => {
      clearUndoTimer();
      clearInfoTimer();
    };
  }, [clearInfoTimer, clearUndoTimer]);

  const handleOpenNewNote = useCallback(() => {
    setEditorState({ open: true, note: null });
  }, []);

  const handleOpenNote = useCallback((note: Note) => {
    setEditorState({ open: true, note });
  }, []);

  const handleCloseEditor = useCallback(() => {
    setEditorState({ open: false, note: null });
  }, []);

  const handleOpenPhoto = useCallback((item: NoteWithAttachment) => {
    setLightboxNoteId(item.note.id);
  }, []);

  const handleTogglePin = useCallback(async (note: Note) => {
    await updateNote(note.id, { pinned: !note.pinned });
  }, []);

  const handleToggleTag = useCallback((tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag],
    );
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setTypeFilter('all');
    setSelectedTags([]);
  }, []);

  const handleCopyMarkdown = useCallback(
    async (item: NoteWithAttachment) => {
      const markdown = serializeNoteToMarkdown(item.note, {
        attachment: item.attachment,
      });
      const copied = await copyTextToClipboard(markdown);
      showInfoToast(copied ? 'Скопировано' : 'Не удалось скопировать');
    },
    [showInfoToast],
  );

  const handleShareNote = useCallback(
    async (item: NoteWithAttachment) => {
      const result = await shareSingleNote(item.note, item.attachment);
      if (result === 'copied') {
        showInfoToast('Скопировано');
      } else if (result === 'failed') {
        showInfoToast('Не удалось поделиться заметкой');
      }
    },
    [showInfoToast],
  );

  const handleBackupCompleted = useCallback((timestamp: number) => {
    const saved = saveLastBackupAt(timestamp);
    setLastBackupAt(saved);
  }, []);

  const handleDeleteNote = useCallback(
    async (id: string) => {
      const previousPending = deletedNoteRef.current;
      if (previousPending && previousPending.id !== id) {
        clearUndoTimer();
        deletedNoteRef.current = null;
        setDeletedNote(null);
        void purgeNoteAttachments(previousPending.id);
      }

      const removed = await deleteNote(id);
      if (!removed) {
        return;
      }

      if (lightboxNoteId === id) {
        setLightboxNoteId(null);
      }

      clearUndoTimer();
      deletedNoteRef.current = removed;
      setDeletedNote(removed);
      undoTimerRef.current = window.setTimeout(() => {
        undoTimerRef.current = null;
        deletedNoteRef.current = null;
        setDeletedNote(null);
        void purgeNoteAttachments(removed.id);
      }, UNDO_TIMEOUT_MS);
    },
    [clearUndoTimer, lightboxNoteId],
  );

  const handleUndoDelete = useCallback(async () => {
    const noteToRestore = deletedNoteRef.current;
    if (!noteToRestore) {
      return;
    }

    clearUndoTimer();
    deletedNoteRef.current = null;
    setDeletedNote(null);
    await restoreNote(noteToRestore);
  }, [clearUndoTimer]);

  const lightboxItem =
    lightboxNoteId !== null
      ? (items.find((entry) => entry.note.id === lightboxNoteId) ?? null)
      : null;

  const editorAttachment =
    editorState.note !== null
      ? (items.find((entry) => entry.note.id === editorState.note?.id)
          ?.attachment ?? null)
      : null;

  const tagChips = useMemo(() => {
    const seen = new Set(availableTags.map((entry) => entry.tag));
    const list = availableTags.map((entry) => entry.tag);
    for (const tag of selectedTags) {
      if (!seen.has(tag)) {
        list.unshift(tag);
      }
    }
    return list;
  }, [availableTags, selectedTags]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    typeFilter !== 'all' ||
    selectedTags.length > 0;

  const showBackupReminderDot =
    totalNotesCount > 0 && isBackupOverdue(lastBackupAt);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="shrink-0 border-b border-slate-200/80 bg-white/95 px-3 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto max-w-md space-y-2">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <label htmlFor="notes-search-input" className="sr-only">
                Поиск по заметкам
              </label>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
                />
              </svg>
              <input
                id="notes-search-input"
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Поиск заметок и #тегов…"
                className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-100/80 pr-11 pl-9 text-base text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:bg-white focus:outline-none dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400 dark:focus:bg-slate-800"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Очистить поиск"
                  className="absolute top-0 right-0 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    className="h-4 w-4"
                    aria-hidden="true"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6 18 18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              ) : null}
            </div>

            <button
              type="button"
              onClick={() => setDiagnosticsOpen(true)}
              aria-label="Диагностика"
              title={
                showBackupReminderDot
                  ? 'Настройки, память и бэкап (рекомендуется резервная копия)'
                  : 'Настройки, память и диагностика'
              }
              className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:bg-slate-100 active:scale-[0.98] dark:border-slate-800 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-800"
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
                  d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.325.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 0 1 1.37.49l1.296 2.247a1.125 1.125 0 0 1-.26 1.431l-1.003.827c-.293.241-.438.613-.43.992a7.723 7.723 0 0 1 0 .255c-.008.378.137.75.43.991l1.004.827c.424.35.534.955.26 1.43l-1.298 2.247a1.125 1.125 0 0 1-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.47 6.47 0 0 1-.22.128c-.331.183-.581.495-.644.869l-.213 1.281c-.09.543-.56.94-1.11.94h-2.594c-.55 0-1.019-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 0 1-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 0 1-1.369-.49l-1.297-2.247a1.125 1.125 0 0 1 .26-1.431l1.004-.827c.292-.24.437-.613.43-.991a6.932 6.932 0 0 1 0-.255c.007-.38-.138-.751-.43-.992l-1.004-.827a1.125 1.125 0 0 1-.26-1.43l1.297-2.247a1.125 1.125 0 0 1 1.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.086.22-.128.332-.183.582-.495.644-.869l.214-1.28Z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                />
              </svg>
              <span
                className={`absolute top-2 right-2 h-2 w-2 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                  diagnostics.isOnline ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
                aria-hidden="true"
              />
              {showBackupReminderDot ? (
                <span
                  data-testid="backup-reminder-dot"
                  className="absolute bottom-2 left-2 h-2 w-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-800"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          </div>

          <div
            role="group"
            aria-label="Фильтр по типу заметок"
            className="grid grid-cols-4 gap-1.5"
          >
            {TYPE_FILTER_OPTIONS.map((option) => {
              const active = typeFilter === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTypeFilter(option.value)}
                  className={`min-h-9 rounded-xl px-2 text-xs font-semibold transition active:scale-[0.98] ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-sky-500 dark:text-slate-950'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {tagChips.length > 0 ? (
            <div
              role="group"
              aria-label="Фильтр по тегам"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5"
            >
              {tagChips.map((tag) => {
                const active = selectedTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleToggleTag(tag)}
                    className={`min-h-8 shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition active:scale-[0.98] ${
                      active
                        ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </header>

      <main className="flex-1 overflow-y-auto overscroll-y-contain px-3 py-3">
        <div className="mx-auto w-full max-w-md">
          <NotesFeed
            items={items}
            isLoading={isLoading}
            hasActiveFilters={hasActiveFilters}
            selectedTags={selectedTags}
            onResetFilters={handleResetFilters}
            onOpenNote={handleOpenNote}
            onOpenPhoto={handleOpenPhoto}
            onTogglePin={(note) => void handleTogglePin(note)}
            onSelectTag={handleToggleTag}
            onCopyMarkdown={(item) => void handleCopyMarkdown(item)}
            onShareNote={(item) => void handleShareNote(item)}
            onDeleteNote={(id) => void handleDeleteNote(id)}
          />
        </div>
      </main>

      <CaptureBar
        onCreateTextNote={handleOpenNewNote}
        onSelectPhotoFile={(file) => setPendingPhotoFile(file)}
        onStartVoiceRecording={voiceRecorder.startRecording}
      />

      {infoToast ? (
        <div
          role="status"
          aria-live="polite"
          className="animate-fade-in pointer-events-none fixed inset-x-0 bottom-[calc(max(env(safe-area-inset-bottom),0.75rem)+5.25rem)] z-50 flex justify-center px-4"
        >
          <div className="rounded-full bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-lg ring-1 ring-white/10 dark:bg-slate-800">
            {infoToast}
          </div>
        </div>
      ) : null}

      <UpdateBanner
        visible={diagnostics.updateAvailable && deletedNote === null && !infoToast}
        onApply={() => void diagnostics.applyUpdate()}
        onDismiss={diagnostics.dismissUpdateBanner}
      />

      <UndoToast
        visible={deletedNote !== null}
        message="Заметка удалена"
        onUndo={() => void handleUndoDelete()}
      />

      <NoteEditorSheet
        open={editorState.open}
        note={editorState.note}
        attachment={editorAttachment}
        autoTagSettings={autoTagController.settings}
        ocrController={ocrController}
        onClose={handleCloseEditor}
        onDelete={handleDeleteNote}
        onNotify={showInfoToast}
      />

      <PhotoPreviewSheet
        file={pendingPhotoFile}
        autoTagSettings={autoTagController.settings}
        onClose={() => setPendingPhotoFile(null)}
      />

      <VoiceRecorderSheet recorder={voiceRecorder} />

      <PhotoLightbox
        item={lightboxItem}
        ocrController={ocrController}
        onClose={() => setLightboxNoteId(null)}
        onEditCaption={handleOpenNote}
        onNotify={showInfoToast}
      />

      <DiagnosticsSheet
        open={diagnosticsOpen}
        onClose={() => setDiagnosticsOpen(false)}
        diagnostics={diagnostics}
        autoTagController={autoTagController}
        theme={theme}
        onChangeTheme={setTheme}
        lastBackupAt={lastBackupAt}
        onBackupCompleted={handleBackupCompleted}
      />
    </div>
  );
}

export default App;
