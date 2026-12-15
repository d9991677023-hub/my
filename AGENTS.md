# AGENTS.md — Инструкция для AI-агента

## О проекте
Local-First PWA для быстрого захвата текстовых заметок, фото-сканов документов и голосовых сообщений.
Приложение работает 100% локально на устройстве (без бэкенда, авторизации и облаков), ориентировано на мобильное использование на **iPhone (iOS Safari PWA)** и хостится на **GitHub Pages**.

## Технический стек
- **Сборка и UI:** Vite, React, TypeScript (`strict: true`), Tailwind CSS
- **PWA / Offline:** `vite-plugin-pwa` (Workbox, `registerType: 'autoUpdate'`)
- **Локальная БД:** `Dexie.js` (IndexedDB)
- **Экспорт:** `JSZip`, Web Share API
- **Тесты:** `Vitest` (для логики БД, парсеров и экспорта)
- **Деплой:** GitHub Pages через GitHub Actions

## Обязательные ограничения (iOS Safari + GitHub Pages)
Нарушение этих правил ломает приложение на iPhone — соблюдай их всегда:

1. **Относительные пути для GitHub Pages:**
   - В `vite.config.ts` обязательно `base: './'`.
   - В PWA-манифесте использовать `start_url: '.'` и `scope: '.'`.
   - Запрещены абсолютные пути от корня (`/icons/...`, `/assets/...`).

2. **Иконки и мета-теги iOS:**
   - iOS игнорирует SVG в манифесте. Обязательны реальные PNG-файлы: `apple-touch-icon.png` (180x180), `pwa-192x192.png`, `pwa-512x512.png`.
   - В `index.html` обязательны:
     - `viewport` с `width=device-width, initial-scale=1, viewport-fit=cover`
     - `apple-mobile-web-app-capable="yes"`
     - `apple-mobile-web-app-status-bar-style="black-translucent"`
     - `link rel="apple-touch-icon" href="./apple-touch-icon.png"`

3. **Мобильная верстка под iPhone:**
   - Использовать `100dvh` вместо `100vh`.
   - Учитывать вырезы экрана через `env(safe-area-inset-top)` и `env(safe-area-inset-bottom)`.
   - Отключить резиновую прокрутку документа: `overscroll-behavior: none`.
   - У всех `input` и `textarea` шрифт строго `>= 16px` (`text-base` в Tailwind), иначе iOS Safari принудительно зумит экран при фокусе.

4. **Медиа и хранилище на iOS:**
   - **Аудио:** Safari не поддерживает `audio/webm`. В `MediaRecorder` всегда определять MIME-тип динамически с приоритетом `audio/mp4`, затем fallback на `audio/webm`.
   - **Камера:** использовать `<input type="file" accept="image/*" capture="environment">`. Перед записью в IndexedDB сжимать через `<canvas>` (макс. 1600px по длинной стороне, JPEG/WebP quality 0.8) и генерировать миниатюру 300px.
   - **Память:** при старте вызывать `navigator.storage?.persist()`.

## Структура проекта
```text
src/
  components/   # Переиспользуемые UI-компоненты
  features/     # Модули по фичам (capture, notes, export, settings)
  db/           # Схема Dexie.js и репозитории
  utils/        # Чистые функции (сжатие фото, парсер тегов, форматтеры)
  types/        # Общие TypeScript-интерфейсы
