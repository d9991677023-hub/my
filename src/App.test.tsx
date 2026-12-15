import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { db } from './db/database';
import {
  createNote,
  createPhotoNote,
  createVoiceNote,
} from './db/notesRepository';

describe('App integration', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await db.notes.clear();
    await db.attachments.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true } as Response));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('renders main screen with search, type chips, empty state, and active capture buttons', async () => {
    render(<App />);

    const searchInput = screen.getByPlaceholderText('Поиск заметок и #тегов…');
    expect(searchInput).toBeInTheDocument();
    expect(searchInput).toHaveClass('text-base');

    const typeGroup = within(
      screen.getByRole('group', { name: 'Фильтр по типу заметок' }),
    );
    expect(typeGroup.getByRole('button', { name: 'Все' })).toBeInTheDocument();
    expect(typeGroup.getByRole('button', { name: 'Текст' })).toBeInTheDocument();
    expect(typeGroup.getByRole('button', { name: 'Фото' })).toBeInTheDocument();
    expect(typeGroup.getByRole('button', { name: 'Голос' })).toBeInTheDocument();

    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();

    const captureNav = within(
      screen.getByRole('navigation', { name: 'Быстрый ввод' }),
    );
    expect(captureNav.getByRole('button', { name: 'Текст' })).toBeEnabled();
    expect(captureNav.getByRole('button', { name: /Скан\/Фото/i })).toBeEnabled();
    expect(captureNav.getByRole('button', { name: 'Голос' })).toBeEnabled();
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

    const navVoiceButton = screen
      .getByRole('navigation', { name: 'Быстрый ввод' })
      .querySelectorAll('button')[2];
    fireEvent.click(navVoiceButton);

    expect(getUserMediaMock).toHaveBeenCalledWith({ audio: true });
    expect(
      await screen.findByText(/Доступ к микрофону запрещён/i),
    ).toBeInTheDocument();
  });

  it('opens diagnostics and auto-tags settings sheet, updates network status, and manages custom rules', async () => {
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
    expect(screen.getByText(`v${__APP_VERSION__}`)).toBeInTheDocument();

    // Theme switcher toggles dark mode
    const themeGroup = screen.getByRole('group', {
      name: 'Выбор темы оформления',
    });
    fireEvent.click(within(themeGroup).getByRole('button', { name: 'Тёмная' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    fireEvent.click(within(themeGroup).getByRole('button', { name: 'Светлая' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);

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

    // Switch to Auto-tags tab and add a custom rule
    fireEvent.click(screen.getByRole('tab', { name: 'Авто-теги' }));
    const keywordInput = screen.getByPlaceholderText('Слово (напр. ремонт)');
    const tagInput = screen.getByPlaceholderText('Тег (напр. стройка)');
    expect(keywordInput).toHaveClass('text-base');
    expect(tagInput).toHaveClass('text-base');

    fireEvent.change(keywordInput, { target: { value: 'ремонт' } });
    fireEvent.change(tagInput, { target: { value: 'квартира' } });
    fireEvent.click(screen.getByRole('button', { name: 'Добавить правило' }));

    expect(await screen.findByText('#квартира')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Сбросить по умолчанию' }));
    expect(screen.queryByText('#квартира')).not.toBeInTheDocument();
  });

  it('creates text note with hashtags and auto-tags, copies Markdown, and supports Undo', async () => {
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(<App />);
    await screen.findByText('Пока нет заметок');

    // Open editor and type text triggering both #стройка and auto-tag #чек
    const captureNav = within(
      screen.getByRole('navigation', { name: 'Быстрый ввод' }),
    );
    fireEvent.click(captureNav.getByRole('button', { name: 'Текст' }));
    const textarea = screen.getByLabelText('Текст заметки');
    expect(textarea).toHaveFocus();

    fireEvent.change(textarea, {
      target: { value: 'Оплатил чек #стройка' },
    });

    expect(screen.getByText('#стройка')).toBeInTheDocument();
    expect(screen.getByText('#чек')).toBeInTheDocument();

    // Dismiss auto-tag #чек and type further — it must not resurrect
    fireEvent.click(screen.getByRole('button', { name: 'Удалить тег #чек' }));
    expect(screen.queryByText('#чек')).not.toBeInTheDocument();

    fireEvent.change(textarea, {
      target: { value: 'Оплатил чек #стройка на 500 руб' },
    });
    expect(screen.queryByText('#чек')).not.toBeInTheDocument();

    // Copy Markdown from editor
    await act(async () => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Копировать Markdown' }),
      );
    });
    expect(await screen.findByText('Скопировано')).toBeInTheDocument();
    expect(writeTextMock).toHaveBeenCalledTimes(1);
    expect(writeTextMock.mock.calls[0][0]).toContain(
      'Оплатил чек #стройка на 500 руб',
    );

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
    });

    expect(
      await screen.findByText('Оплатил чек #стройка на 500 руб'),
    ).toBeInTheDocument();

    // Backup reminder dot appears because DB has notes and backup was never done
    expect(screen.getByTestId('backup-reminder-dot')).toBeInTheDocument();

    // Open Storage & Backup tab and verify stats + 2-step clear all data
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Диагностика' }));
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Память' }));
    expect(await screen.findByText('Бэкап ещё не делался')).toBeInTheDocument();
    expect(await screen.findByText(/Всего заметок:/i)).toBeInTheDocument();
    expect(screen.getByText('Офлайн-OCR (rus+eng)')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Загрузить модель заранее' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Очистить все данные' }));
    expect(
      screen.getByText(/Удалить все заметки, фото и голосовые записи/i),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Да, удалить всё' }));
    });
    expect(
      await screen.findByText('Все заметки и медиафайлы удалены.'),
    ).toBeInTheDocument();
    expect(await db.notes.count()).toBe(0);

    fireEvent.click(screen.getByRole('button', { name: 'Закрыть диагностику' }));
    expect(await screen.findByText('Пока нет заметок')).toBeInTheDocument();
  });

  it('pins notes with section header, filters by type and card tag click, and handles photo/voice Undo', async () => {
    await createNote({
      content: 'Старая текстовая заметка',
      tags: ['идея'],
      createdAt: 1000,
    });

    const photoEntry = await createPhotoNote({
      content: 'Договор аренды',
      tags: ['скан', 'документ'],
      blob: new Blob(['full-jpeg'], { type: 'image/jpeg' }),
      thumbnailBlob: new Blob(['thumb-jpeg'], { type: 'image/jpeg' }),
      size: 2048,
      createdAt: 2000,
    });

    await createVoiceNote({
      content: 'Диктовка по встрече',
      tags: ['голос'],
      blob: new Blob(['audio-data'], { type: 'audio/mp4' }),
      mimeType: 'audio/mp4',
      durationSec: 15,
      createdAt: 3000,
    });

    render(<App />);

    expect(await screen.findByText('Договор аренды')).toBeInTheDocument();
    expect(screen.getByText('2.0 КБ')).toBeInTheDocument();
    expect(screen.getByText('Голос · 00:15')).toBeInTheDocument();

    // Pin the oldest text note -> "Закреплено" divider appears
    const pinButtons = screen.getAllByRole('button', {
      name: 'Закрепить заметку',
    });
    await act(async () => {
      fireEvent.click(pinButtons[2]);
    });

    expect(await screen.findByText('Закреплено')).toBeInTheDocument();

    // Filter by clicking #документ directly on the photo card
    const cardTagButtons = screen.getAllByRole('button', { name: '#документ' });
    fireEvent.click(cardTagButtons[cardTagButtons.length - 1]);

    expect(screen.getByText('Договор аренды')).toBeInTheDocument();
    expect(screen.queryByText('Диктовка по встрече')).not.toBeInTheDocument();

    // Reset tag filter via header chip and test type filter
    const headerTagButton = screen
      .getByRole('group', { name: 'Фильтр по тегам' })
      .querySelector('button[aria-pressed="true"]');
    expect(headerTagButton).not.toBeNull();
    fireEvent.click(headerTagButton!);

    const typeGroup = screen.getByRole('group', {
      name: 'Фильтр по типу заметок',
    });
    const photoTypeBtn = Array.from(typeGroup.querySelectorAll('button')).find(
      (btn) => btn.textContent === 'Фото',
    )!;
    fireEvent.click(photoTypeBtn);
    expect(screen.getByText('Договор аренды')).toBeInTheDocument();
    expect(screen.queryByText('Старая текстовая заметка')).not.toBeInTheDocument();

    // Open and close lightbox, verify OCR button is present
    fireEvent.click(screen.getByRole('button', { name: 'Открыть фото' }));
    expect(
      screen.getByRole('dialog', { name: 'Просмотр фото' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Распознать текст' }),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Закрыть просмотр фото' }),
    );

    // Delete photo note and expire 5s timer -> attachment purged
    const setTimeoutSpy = vi.spyOn(window, 'setTimeout');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Удалить заметку' }));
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
