# Карманный сканер

Local-First PWA для быстрого захвата текстовых заметок, фото-сканов документов и голосовых сообщений.
Приложение работает полностью локально на устройстве (без бэкенда, авторизации и облаков), ориентировано на **iPhone (iOS Safari PWA)** и разворачивается на **GitHub Pages**.

## Стек

- Vite + React + TypeScript (`strict: true`)
- Tailwind CSS
- `vite-plugin-pwa` (Workbox, `registerType: 'autoUpdate'`)
- Vitest + Testing Library

## Команды

```bash
npm install
npm run dev
npm test -- --run
npm run build
```

## Деплой на GitHub Pages

1. Откройте настройки репозитория на GitHub: **Settings → Pages**.
2. В разделе **Build and deployment → Source** выберите **GitHub Actions**.
3. Workflow `.github/workflows/deploy.yml` автоматически прогоняет тесты, собирает `./dist` и публикует сайт при каждом пуше в ветку `main`.

## Установка на iPhone

1. Откройте опубликованный URL в **Safari** на iPhone.
2. Нажмите кнопку **«Поделиться»** → **«На экран «Домой»»**.
3. Запустите приложение с домашнего экрана — оно откроется в полноэкранном режиме `standalone`.
