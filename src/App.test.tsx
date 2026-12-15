import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { db } from './db/database';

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

  it('renders main screen with search, empty state, and bottom capture buttons', async () => {
    render(<App />);

    const searchInput = screen.getByPlaceholderText('Поиск заметок…');
    expect(searchInput).toBeInTheDocument();
    expect(searchInput).toHaveClass('text-base');

    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    const textButton = screen.getByRole('button', { name: 'Текст' });
    expect(textButton).toBeEnabled();

    const photoButton = screen.getByRole('button', { name: /Скан\/Фото/i });
    expect(photoButton).toBeDisabled();

    const voiceButton = screen.getByRole('button', { name: /Голос/i });
    expect(voiceButton).toBeDisabled();

    expect(screen.getAllByText('Скоро')).toHaveLength(2);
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

    // Empty note is not saved
    fireEvent.click(screen.getByRole('button', { name: 'Текст' }));
    const textarea = screen.getByLabelText('Текст заметки');
    expect(textarea).toHaveFocus();
    expect(textarea).toHaveClass('text-base');

    fireEvent.change(textarea, { target: { value: '   ' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    });
    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    // Create and save note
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

    // Reopen card and edit with debounce autosave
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

    // Search filter
    const searchInput = screen.getByPlaceholderText('Поиск заметок…');
    fireEvent.change(searchInput, { target: { value: 'несуществующее' } });
    expect(await screen.findByText('Ничего не найдено')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Сбросить поиск' }));
    expect(
      await screen.findByText('Обновленная быстрая заметка'),
    ).toBeInTheDocument();

    // Delete with 5s Undo toast and restore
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
});
