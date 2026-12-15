import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { db } from './db/database';
import { createPhotoNote, createVoiceNote } from './db/notesRepository';

describe('App integration', () => {
  beforeEach(async () => {
    await db.notes.clear();
    await db.attachments.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true } as Response));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders main screen with search, empty state, and active bottom capture buttons', async () => {
    render(<App />);

    const searchInput = screen.getByPlaceholderText('Поиск заметок…');
    expect(searchInput).toBeInTheDocument();
    expect(searchInput).toHaveClass('text-base');

    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Текст' })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Скан\/Фото/i })).toBeEnabled();
    expect(screen.getByRole('button', { name: /Голос/i })).toBeEnabled();
    expect(screen.queryByText('Скоро')).not.toBeInTheDocument();
  });

  it('shows camera and gallery options under photo button with iOS attributes', async () => {
    render(<App />);
    await screen.findByText('Пока нет заметок');

    fireEvent.click(screen.getByRole('button', { name: /Скан\/Фото/i }));

    const cameraLabel = screen.getByText('Камера').closest('label');
    const galleryLabel = screen.getByText('Галерея').closest('label');

    const cameraInput = cameraLabel?.querySelector('input[type="file"]');
    const galleryInput = galleryLabel?.querySelector('input[type="file"]');

    expect(cameraInput).toHaveAttribute('accept', 'image/*');
    expect(cameraInput).toHaveAttribute('capture', 'environment');

    expect(galleryInput).toHaveAttribute('accept', 'image/*');
    expect(galleryInput).not.toHaveAttribute('capture');
  });

  it('requests microphone directly on voice click and handles permission denial', async () => {
    const getUserMediaMock = vi
      .fn()
      .mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));

    vi.stubGlobal('navigator', {
      ...navigator,
      mediaDevices: { getUserMedia: getUserMediaMock },
    });
    vi.stubGlobal('MediaRecorder', vi.fn());

    render(<App />);
    await screen.findByText('Пока нет заметок');

    fireEvent.click(screen.getByRole('button', { name: /Голос/i }));

    expect(getUserMediaMock).toHaveBeenCalledWith({ audio: true });
    expect(
      await screen.findByText(/Доступ к микрофону запрещён/i),
    ).toBeInTheDocument();
  });

  it('opens diagnostics sheet and updates network status from real fetch reachability', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValue(new Error('Airplane mode')),
    );

    render(<App />);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Диагностика' }));
    });

    expect(
      screen.getByRole('heading', { name: 'Диагностика PWA' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Режим запуска')).toBeInTheDocument();
    expect(screen.getByText('Статус сети')).toBeInTheDocument();
    expect(screen.getByText('Service Worker')).toBeInTheDocument();
    expect(screen.getByText('Постоянное хранилище')).toBeInTheDocument();
    expect(screen.getByText('Версия сборки')).toBeInTheDocument();
    expect(screen.getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Офлайн')).toBeInTheDocument();
    });

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true } as Response));
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });

    await waitFor(() => {
      expect(screen.getByText('Онлайн')).toBeInTheDocument();
    });
  });

  it('creates, autosaves, edits, searches, deletes, and restores a text note', async () => {
    render(<App />);

    await screen.findByText('Пока нет заметок');

    fireEvent.click(screen.getByRole('button', { name: 'Текст' }));
    const textarea = screen.getByLabelText('Текст заметки');
    expect(textarea).toHaveFocus();
    expect(textarea).toHaveClass('text-base');

    fireEvent.change(textarea, { target: { value: '   ' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    });
    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Текст' }));
    fireEvent.change(screen.getByLabelText('Текст заметки'), {
      target: { value: 'Первая быстрая заметка' },
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    });

    expect(
      await screen.findByText('Первая быстрая заметка'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByText('Первая быстрая заметка'));
    const editTextarea = screen.getByLabelText('Текст заметки');
    fireEvent.change(editTextarea, {
      target: { value: 'Обновленная быстрая заметка' },
    });

    await waitFor(() => {
      expect(screen.getByText('Сохранено')).toBeInTheDocument();
    });

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    });

    expect(
      await screen.findByText('Обновленная быстрая заметка'),
    ).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText('Поиск заметок…');
    fireEvent.change(searchInput, { target: { value: 'несуществующее' } });
    expect(await screen.findByText('Ничего не найдено')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Сбросить поиск' }));
    expect(
      await screen.findByText('Обновленная быстрая заметка'),
    ).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Удалить заметку' }));
    });

    expect(await screen.findByText('Заметка удалена')).toBeInTheDocument();
    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Отменить' }));
    });

    expect(
      await screen.findByText('Обновленная быстрая заметка'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Заметка удалена')).not.toBeInTheDocument();
  });

  it('renders photo and voice cards, opens photo lightbox, and handles Undo with attachment cleanup', async () => {
    const photoEntry = await createPhotoNote({
      content: 'Договор аренды',
      blob: new Blob(['full-jpeg'], { type: 'image/jpeg' }),
      thumbnailBlob: new Blob(['thumb-jpeg'], { type: 'image/jpeg' }),
      size: 2048,
      createdAt: 1000,
    });

    await createVoiceNote({
      content: 'Диктовка по встрече',
      blob: new Blob(['audio-data'], { type: 'audio/mp4' }),
      mimeType: 'audio/mp4',
      durationSec: 15,
      createdAt: 2000,
    });

    render(<App />);

    expect(await screen.findByText('Договор аренды')).toBeInTheDocument();
    expect(screen.getByText('2.0 КБ')).toBeInTheDocument();
    expect(screen.getByText('Диктовка по встрече')).toBeInTheDocument();
    expect(screen.getByText('Голос · 00:15')).toBeInTheDocument();

    const audioEl = screen.getByLabelText('Воспроизведение голосовой заметки');
    expect(audioEl).toHaveAttribute('controls');
    expect(audioEl).toHaveAttribute('playsinline');
    expect(audioEl).toHaveAttribute('preload', 'metadata');

    // Open and close lightbox
    fireEvent.click(screen.getByRole('button', { name: 'Открыть фото' }));
    expect(
      screen.getByRole('dialog', { name: 'Просмотр фото' }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Закрыть просмотр фото' }),
    );
    expect(
      screen.queryByRole('dialog', { name: 'Просмотр фото' }),
    ).not.toBeInTheDocument();

    // Delete photo note and undo -> attachment stays intact
    const deleteButtons = screen.getAllByRole('button', {
      name: 'Удалить заметку',
    });
    await act(async () => {
      fireEvent.click(deleteButtons[1]);
    });

    expect(await screen.findByText('Заметка удалена')).toBeInTheDocument();
    expect(
      await db.attachments.where('noteId').equals(photoEntry.note.id).count(),
    ).toBe(1);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Отменить' }));
    });
    expect(await screen.findByText('Договор аренды')).toBeInTheDocument();

    // Delete again and let 5s timer expire -> attachment is purged
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    const deleteButtonsAfterUndo = screen.getAllByRole('button', {
      name: 'Удалить заметку',
    });
    await act(async () => {
      fireEvent.click(deleteButtonsAfterUndo[1]);
    });

    expect(await screen.findByText('Заметка удалена')).toBeInTheDocument();

    const undoCall = [...setTimeoutSpy.mock.calls]
      .reverse()
      .find(([, delay]) => delay === 5000);
    expect(undoCall).toBeDefined();

    await act(async () => {
      const callback = undoCall?.[0] as (() => void) | undefined;
      callback?.();
    });
    setTimeoutSpy.mockRestore();

    await waitFor(async () => {
      expect(
        await db.attachments
          .where('noteId')
          .equals(photoEntry.note.id)
          .count(),
      ).toBe(0);
    });
  });
});
