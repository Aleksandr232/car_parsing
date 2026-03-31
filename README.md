# Encar Catalog

Парсер объявлений с [Encar](https://www.encar.com) (국산) и локальная витрина каталога в браузере: фильтры, пагинация, светлая/тёмная тема.

## Требования

- **Node.js** 18 или новее  
- Доступ в интернет (запросы к API Encar)

## Установка

```bash
cd car_parsong
npm install
```

## Настройка (опционально)

Скопируйте пример переменных окружения и при необходимости отредактируйте:

```bash
copy .env.example .env
```

Основные параметры см. в `.env.example`: порт сервера, расписание ежедневного парсинга, параметры выгрузки Encar (`ENCAR_QUERY`, `ENCAR_PAGE_SIZE`, `ENCAR_MAX_PAGES` и т.д.).

## Запуск

### 1. Загрузить данные (JSON)

Один раз или когда нужно обновить файл вручную:

```bash
npm run scrape
```

Результат по умолчанию: `data/listings.json` (каталог создаётся автоматически).

### 2. Сайт с каталогом

```bash
npm start
```

Откройте в браузере: **http://localhost:3000** (порт по умолчанию; можно задать `PORT` в `.env`).

Пока сервер **запущен**, по расписанию выполняется **ежедневный** парсинг (по умолчанию в **03:00** локального времени машины — настройки `SCRAPE_HOUR` / `SCRAPE_MINUTE`). Если файла `data/listings.json` ещё нет, при первом старте сервера выполняется первая выгрузка (если не отключено `RUN_SCRAPE_ON_START=false`).

### Ручной запуск парсинга без перезапуска сервера

```http
POST http://localhost:3000/api/scrape
```

Если в `.env` задан `SCRAPE_SECRET`, добавьте query: `?token=ВАШ_СЕКРЕТ`.

## API для фронта

| Метод | Путь | Описание |
|--------|------|----------|
| GET | `/api/listings` | JSON с объявлениями (как в `listings.json`) |

## Структура проекта

| Путь | Назначение |
|------|------------|
| `src/encarClient.js` | Запросы к API Encar |
| `src/scrape.js` | Логика парсинга и сохранения в JSON |
| `src/index.js` | Точка входа только для `npm run scrape` |
| `src/server.js` | HTTP-сервер, раздача `public/`, расписание, `GET /api/listings` |
| `public/` | Статика: лендинг, стили, тема и пагинация на клиенте |
| `data/listings.json` | Выгрузка (в `.gitignore` может быть папка `data/`) |

## Кратко

1. `npm install`  
2. `npm run scrape` — получить данные  
3. `npm start` — открыть **http://localhost:3000**

## Публикация на GitHub

Создать репозиторий и отправить код нужно **под вашим аккаунтом** (нужны логин и токен/SSH). Из корня проекта:

### 1. Репозиторий на сайте GitHub

1. Зайдите на [github.com/new](https://github.com/new).  
2. Укажите имя репозитория (например `encar-catalog`).  
3. Оставьте репозиторий **пустым**: без README, `.gitignore` и лицензии (их уже есть в проекте).  
4. Нажмите **Create repository**.

### 2. Git в папке проекта

```bash
cd d:\car_parsong
git init -b main
git add .
git commit -m "Initial commit: Encar parser and catalog UI"
```

На Windows можно один раз запустить **`scripts\init-git.cmd`** из корня проекта — он выполнит `git init`, `add` и `commit` (если ещё нет папки `.git`).

### 3. Привязка к GitHub и push

Подставьте **ваш** логин и имя репозитория:

```bash
git remote add origin https://github.com/ВАШ_ЛОГИН/ИМЯ_РЕПО.git
git push -u origin main
```

При запросе пароля используйте **Personal Access Token** (GitHub → Settings → Developer settings → Personal access tokens), не пароль от аккаунта.

**Через SSH** (если настроен ключ):

```bash
git remote add origin git@github.com:ВАШ_ЛОГИН/ИМЯ_РЕПО.git
git push -u origin main
```

### Вариант: GitHub CLI

Если установлен [`gh`](https://cli.github.com/) и выполнен `gh auth login`:

```bash
cd d:\car_parsong
git init -b main
git add .
git commit -m "Initial commit"
gh repo create encar-catalog --public --source=. --remote=origin --push
```

Папки `node_modules/`, `data/`, файл `.env` в репозиторий не попадут — они перечислены в `.gitignore`.
