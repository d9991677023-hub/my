import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';

describe('App smoke test', () => {
  it('renders diagnostic screen and reacts to online/offline events', async () => {
    render(<App />);

    expect(
      screen.getByRole('heading', { name: 'Карманный сканер' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Режим запуска')).toBeInTheDocument();
    expect(screen.getByText('Статус сети')).toBeInTheDocument();
    expect(screen.getByText('Service Worker')).toBeInTheDocument();
    expect(screen.getByText('Постоянное хранилище')).toBeInTheDocument();
    expect(screen.getByText('Версия сборки')).toBeInTheDocument();
    expect(screen.getAllByText(`v${__APP_VERSION__}`).length).toBeGreaterThanOrEqual(
      1,
    );
    expect(
      screen.getByRole('button', { name: 'Проверить обновление' }),
    ).toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText('Офлайн')).toBeInTheDocument();

    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByText('Онлайн')).toBeInTheDocument();
  });
});
