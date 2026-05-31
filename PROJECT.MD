# Voice Notes — Голосовые заметки

Мобильное веб-приложение для записи голосовых заметок с автоматической транскрипцией через OpenAI и хранением в Supabase.

---

## Стек технологий

| Категория | Технология | Версия |
|-----------|------------|--------|
| Framework | Next.js (App Router, Turbopack) | 16.2.6 |
| UI | React | 19.2.4 |
| Язык | TypeScript | ^5 |
| Стили | Tailwind CSS | ^4 |
| UI-компоненты | shadcn/ui (preset `b4hsK5y48`) | 4.8.3 |
| Анимации | Framer Motion | ^12.40.0 |
| База данных | Supabase (PostgreSQL + Storage) | supabase-js ^2.106.2 |
| Транскрипция | OpenAI (`gpt-4o-transcribe`) | openai ^6.39.1 |
| Иконки | Lucide React | ^1.17.0 |
| Уведомления | Sonner | ^2.0.7 |
| Шрифт | Inter (основной), Geist, Geist Mono | — |

---

## Возможности

- Запись аудио через микрофон браузера (WebM/MP4)
- Два режима записи:
  - **Удержание** — зажать кнопку, отпустить для остановки
  - **Блокировка** — нажать для старта, нажать снова для остановки (+ кнопка «Отмена»)
- Автоматическая транскрипция через OpenAI API
- Сохранение аудио в Supabase Storage, метаданных — в PostgreSQL
- Список заметок с раскрывающимися карточками
- Воспроизведение аудио, копирование текста, удаление заметки
- Тёмная тема с красным акцентом (shadcn preset)
- Плавные анимации (Framer Motion)
- Интерфейс на русском языке

---

## Структура проекта

```
voice-notes/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── transcribe/
│   │   │       └── route.ts       # POST — транскрипция аудио через OpenAI
│   │   ├── globals.css            # CSS-переменные темы (light/dark)
│   │   ├── layout.tsx             # Root layout, dark theme, Toaster
│   │   └── page.tsx               # Главная страница (весь UI)
│   ├── components/
│   │   ├── PttButton.tsx          # Кнопка push-to-talk с анимациями
│   │   ├── NoteCard.tsx           # Карточка заметки (раскрытие, действия)
│   │   └── ui/                    # shadcn-компоненты
│   │       ├── button.tsx
│   │       ├── card.tsx
│   │       ├── badge.tsx
│   │       ├── separator.tsx
│   │       ├── scroll-area.tsx
│   │       ├── sonner.tsx
│   │       ├── switch.tsx
│   │       └── sheet.tsx
│   ├── hooks/
│   │   └── useAudioRecorder.ts    # Логика записи аудио (MediaRecorder API)
│   ├── lib/
│   │   ├── supabase/
│   │   │   ├── client.ts          # Browser Supabase client (@supabase/ssr)
│   │   │   ├── notes.ts           # CRUD для таблицы notes
│   │   │   └── storage.ts         # Upload/delete аудио в bucket `audio`
│   │   └── utils.ts               # cn() — утилита для Tailwind классов
│   └── types/
│       └── database.ts            # TypeScript типы Note, NoteInsert
├── .env.local                     # Секреты (не в git)
├── .env.example                   # Шаблон переменных окружения
├── components.json                # Конфиг shadcn/ui
├── package.json
└── PROJECT.MD                     # Этот файл
```

---

## Быстрый старт

### 1. Установка зависимостей

```bash
npm install
```

### 2. Переменные окружения

Скопировать `.env.example` → `.env.local` и заполнить:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
OPENAI_API_KEY=sk-...
```

### 3. Supabase — схема БД

Таблица `notes`:

```sql
create table notes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz default now(),
  duration_seconds integer not null,
  transcript text,
  audio_url text,
  title text
);
```

Storage bucket `audio` (public read для воспроизведения):

- Создать bucket с именем `audio`
- Включить public access для чтения файлов
- RLS-политики: разрешить insert/select/delete для anon (или настроить auth при необходимости)

### 4. Запуск

```bash
npm run dev     # http://localhost:3000
npm run build   # production build
npm run start   # production server
npm run lint    # ESLint
```

---

## Переменные окружения

| Переменная | Где используется | Описание |
|------------|------------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | client-side | URL проекта Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | client-side | Anon key для браузерного клиента |
| `SUPABASE_SERVICE_ROLE_KEY` | server-side (резерв) | Service role key (пока не используется в коде) |
| `OPENAI_API_KEY` | `/api/transcribe` | Ключ OpenAI для транскрипции |

> `.env.local` и `.env.example` игнорируются git (правило `.env*` в `.gitignore`).

---

## API

### `POST /api/transcribe`

Транскрибирует аудиофайл через OpenAI.

**Request:** `multipart/form-data`, поле `audio` (File)

**Response 200:**
```json
{ "transcript": "текст транскрипции" }
```

**Response 400:**
```json
{ "error": "No audio file provided" }
```

**Response 500:**
```json
{ "error": "Transcription failed" }
```

**Модель:** `gpt-4o-transcribe`, формат ответа: `text`

---

## Типы данных

```typescript
// src/types/database.ts

export type Note = {
  id: string
  created_at: string
  duration_seconds: number
  transcript: string | null
  audio_url: string | null
  title: string | null
}

export type NoteInsert = Omit<Note, 'id' | 'created_at'>
```

---

## Пользовательский flow

```
1. Пользователь выбирает режим (Удержание / Блокировка)
2. Записывает аудио через PttButton → useAudioRecorder (MediaRecorder)
3. При остановке:
   a. Аудио загружается в Supabase Storage (bucket: audio)
   b. POST /api/transcribe → OpenAI транскрипция
   c. createNote() → запись в таблицу notes
   d. Новая заметка появляется в списке
   e. resetRecording() → кнопка возвращается в idle
4. В карточке заметки: Слушать / Копировать / Удалить
```

---

## Компоненты

### `PttButton`
- Push-to-talk кнопка с pulse-кольцами при записи
- Статусы: «держи» / «нажми» / «отпусти», «Распознаю...»
- Framer Motion: scale, pulse rings, AnimatePresence для иконок

### `NoteCard`
- Превью транскрипции (80 символов), дата (Сегодня/Вчера), длительность
- Раскрытие с анимацией height (Framer Motion)
- Действия: Слушать, Копировать, Удалить

### `page.tsx` (Home)
- Заголовок + счётчик заметок (склонение: заметка/заметки/заметок)
- Переключатель режима с sliding pill (`layoutId="mode-pill"`)
- Список заметок с AnimatePresence (enter/exit анимации)
- Toast-уведомления через Sonner

---

## Хук `useAudioRecorder`

| Экспорт | Описание |
|---------|----------|
| `recordingState` | `'idle'` \| `'recording'` \| `'processing'` |
| `recordingMode` | `'hold'` \| `'lock'` |
| `duration` | Секунды записи |
| `startRecording()` | Запрос микрофона, MediaRecorder start |
| `stopRecording()` | Остановка, возврат Blob |
| `cancelRecording()` | Отмена без сохранения |
| `resetRecording()` | Сброс в idle после обработки |
| `setRecordingMode()` | Переключение hold/lock |

**Формат аудио:** `audio/webm;codecs=opus` → fallback `audio/mp4` → `audio/webm`

---

## Supabase — клиентские функции

### `getNotes()`
Выборка всех заметок, сортировка по `created_at DESC`.

### `createNote(note: NoteInsert)`
Вставка новой заметки, возврат созданной записи.

### `deleteNote(id: string)`
Удаление заметки по ID.

### `uploadAudio(blob, filename)`
Загрузка в bucket `audio`, возврат public URL.

### `deleteAudio(filename)`
Удаление файла из bucket `audio`.

---

## UI / Тема

- **Тема:** тёмная (`className="dark"` на `<html>`)
- **Preset shadcn:** `b4hsK5y48` — dark theme, red accent, Inter, Lucide icons
- **Стиль:** `radix-luma`, base color `neutral`
- **Radius:** `0.625rem` (default)
- **Toaster:** Sonner, `theme="dark"`

CSS-переменные определены в `src/app/globals.css` (`:root` и `.dark`).

---

## shadcn/ui — установленные компоненты

```
button, card, badge, separator, scroll-area, sonner, switch, sheet
```

Добавление новых:
```bash
npx shadcn@latest add <component-name>
```

---

## Известные особенности и исправления

| Проблема | Решение |
|----------|---------|
| Заметки не отображались при загрузке | Убран конфликтующий `layout` в Framer Motion; `initial={false}` для уже загруженных заметок |
| Кнопка застревала на «Распознаю...» | Добавлен `resetRecording()` в `finally` блоке `handleStop` |
| Stale closure в `stopRecording` | Состояние записи читается через `recordingStateRef` |
| Framer Motion не анимирует `hsl(var(--...))` | Цвета кнопки PTT через Tailwind-классы, не через `animate.borderColor` |
| Turbopack root warning | Next.js обнаруживает несколько `package-lock.json` (в проекте и в home dir) — не критично |

---

## Скрипты npm

| Команда | Описание |
|---------|----------|
| `npm run dev` | Dev-сервер на localhost:3000 |
| `npm run build` | Production сборка |
| `npm run start` | Запуск production сервера |
| `npm run lint` | ESLint проверка |

---

## Деплой

Проект совместим с Vercel. Необходимо:

1. Задать все переменные окружения в Vercel Dashboard
2. Убедиться, что Supabase bucket `audio` доступен публично для чтения
3. `npm run build` должен проходить без ошибок

---

## TODO / Возможные улучшения

- [ ] Обновить `metadata.title` в `layout.tsx` («Голосовые заметки»)
- [ ] Установить `lang="ru"` на `<html>`
- [ ] Аутентификация пользователей (Supabase Auth + RLS per user)
- [ ] Использовать shadcn `Toaster` вместо прямого импорта из `sonner`
- [ ] Исправить контраст кнопок в `NoteCard` (`bg-secondary` вместо `bg-accent`)
- [ ] Добавить `turbopack.root` в `next.config` для устранения warning
- [ ] Offline/PWA поддержка
- [ ] Редактирование транскрипции
- [ ] Поиск по заметкам
