# bot-downloader

Telegram-бот для скачивания видео и аудио по ссылкам. Поддерживает YouTube, Instagram, TikTok и сотни других платформ через [yt-dlp](https://github.com/yt-dlp/yt-dlp).

## Как это работает

1. Пользователь отправляет боту ссылку на видео
2. Бот предлагает выбрать формат: видео (MP4) или аудио (MP3)
3. Задача помещается в очередь Redis (BullMQ)
4. Worker скачивает файл через yt-dlp и отправляет его обратно в Telegram
5. Временный файл удаляется с диска

## Стек

- **NestJS** — фреймворк приложения
- **nestjs-telegraf / Telegraf** — Telegram Bot API
- **BullMQ + Redis** — очередь задач с retry-механизмом
- **yt-dlp** — скачивание медиа
- **ffmpeg** — конвертация аудио и склейка видео/аудио потоков

## Требования

### Для запуска через Docker (рекомендуется)

- Docker + Docker Compose

### Для локального запуска

- Node.js 18+
- Docker (для Redis)
- [yt-dlp](https://github.com/yt-dlp/yt-dlp)
- [ffmpeg](https://ffmpeg.org/)

### Установка системных зависимостей (macOS)

```bash
brew install yt-dlp ffmpeg
```

### Установка системных зависимостей (Ubuntu/Debian)

```bash
sudo apt install ffmpeg
sudo curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp
```

## Запуск через Docker

Самый простой способ — всё необходимое (бот, Redis, ffmpeg, yt-dlp) поднимается одной командой.

### 1. Клонировать репозиторий

```bash
git clone <repo-url>
cd bot-downloader
```

### 2. Запустить

```bash
BOT_TOKEN=your_telegram_bot_token docker-compose up -d
```

Или через `.env` файл:

```bash
echo "BOT_TOKEN=your_telegram_bot_token" > .env
docker-compose up -d
```

Токен бота получить у [@BotFather](https://t.me/BotFather) в Telegram.

### Пересборка после изменений

```bash
docker-compose up -d --build
```

### Остановить

```bash
docker-compose down
```

### Разработка с hot-reload в контейнере

Запускает бота с `nest start --watch` — при изменении `.ts` файлов автоматически перекомпилирует и перезапускает:

```bash
BOT_TOKEN=your_telegram_bot_token docker-compose --profile dev up bot-dev
```

---

## Запуск локально

### 1. Клонировать репозиторий

```bash
git clone <repo-url>
cd bot-downloader
```

### 2. Установить зависимости

```bash
npm install
```

### 3. Настроить переменные окружения

```bash
cp .env.example .env
```

Отредактировать `.env`:

```env
BOT_TOKEN=your_telegram_bot_token
REDIS_HOST=localhost
REDIS_PORT=6379
DOWNLOAD_DIR=/tmp/downloads
```

Токен бота получить у [@BotFather](https://t.me/BotFather) в Telegram.

### 4. Запустить Redis

```bash
docker-compose up -d
```

### 5. Запустить бота

Режим разработки (с hot-reload):

```bash
npm run start:dev
```

Production-сборка:

```bash
npm run build
npm run start
```

## Структура проекта

```
src/
├── main.ts                        # Точка входа
├── app.module.ts                  # Корневой модуль
├── bot/
│   ├── bot.module.ts              # Конфигурация модуля бота
│   ├── bot.service.ts             # Валидация URL, постановка задач в очередь
│   └── bot.update.ts              # Обработчики команд и callback-кнопок
└── downloader/
    ├── downloader.module.ts       # Конфигурация модуля скачивания
    ├── downloader.service.ts      # Вызов yt-dlp, управление файлами
    ├── downloader.processor.ts    # Worker: обработка задач из очереди
    └── downloader.constants.ts    # Константы (имя очереди, типы форматов)
```

## Переменные окружения

| Переменная     | Описание                              | По умолчанию      |
|----------------|---------------------------------------|-------------------|
| `BOT_TOKEN`    | Токен Telegram-бота (обязательно)     | —                 |
| `REDIS_HOST`   | Хост Redis                            | `localhost`       |
| `REDIS_PORT`   | Порт Redis                            | `6379`            |
| `DOWNLOAD_DIR` | Директория для временных файлов       | `/tmp/downloads`  |
