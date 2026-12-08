# Публичная версия 1.2 — пошаговый деплой

Публичная версия — это один файл `dist/index.html` в браузерном деморежиме: без сервера, без базы, без ключей OpenAI. История вымышленных учеников A-07, B-12, C-03 хранится в localStorage браузера посетителя. Личные данные вводить нельзя. Поисковые роботы закрыты (`robots.txt`, `X-Robots-Tag: noindex`).

Перед деплоем локально: `npm ci && npm test && npm run build:demo`. Проверка готового сайта: `node scripts/pages-site.mjs`, затем `cd site && python3 -m http.server 8765` и `node review/verify-dist.mjs http://127.0.0.1:8765/` (нужен Chromium, путь в `QADAM_CHROMIUM`).

## Вариант А — GitHub Pages (рекомендуем)

Workflow уже в репозитории: `.github/workflows/pages.yml`. Он запускает тесты, typecheck, собирает демо и публикует `site/`.

1. Создайте на github.com новый репозиторий, например `qadam-ai` (Public; для Pages на бесплатном аккаунте нужен публичный репозиторий).
2. В папке проекта:
   ```bash
   git remote add origin https://github.com/<ВАШ_ЛОГИН>/qadam-ai.git
   ```
   ```bash
   git branch -M main
   ```
   ```bash
   git push -u origin main
   ```
   Если проект пришёл архивом с `Qadam-history.bundle`: `git clone Qadam-history.bundle qadam-ai`, затем шаги выше внутри `qadam-ai`.
3. В репозитории: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
4. Откройте вкладку **Actions** → workflow **pages** → **Run workflow** (или он стартует сам после push в `main`). Ждите зелёную галочку у шагов `build` и `deploy` (≈2–3 мин).
5. Адрес появится в **Settings → Pages** и в шаге `deploy`: `https://<ВАШ_ЛОГИН>.github.io/qadam-ai/`.
6. Проверьте адрес: `node review/verify-dist.mjs https://<ВАШ_ЛОГИН>.github.io/qadam-ai/` — последняя строка «Mode: anonymous public URL», ошибок страницы нет.
7. Впишите адрес в README.md («Публичная версия 1.2») и в docs/project-card.md.

## Вариант Б — Vercel

Настройки уже в `vercel.json` (сборка `npm run build:demo && node scripts/pages-site.mjs`, каталог `site`, без Next.js-сервера).

1. Загрузите проект на GitHub (шаг 2 варианта А).
2. vercel.com → **Add New… → Project** → **Import** нужного репозитория.
3. Framework Preset оставьте **Other** — значения из `vercel.json` подставятся сами. Переменные окружения не нужны: ключ OpenAI в публичную версию не кладём.
4. **Deploy**. Адрес вида `https://qadam-ai-<…>.vercel.app`.
5. Проверка — как в шаге 6 варианта А.

## Что не публикуется

Школьная версия (Next.js + SQLite, кабинет педагога с паролем, облачная генерация) в публичный деплой не входит: ей нужен свой сервер с постоянным диском и HTTPS (см. README, «Школьная версия»).

## План Б на сцене

Если интернета нет: откройте `dist/index.html` из архива прямо с ноутбука — это тот же файл, он работает без сети.

Адрес публичной версии 1.2: https://qoldau-hackathon.vercel.app (Vercel, проверен review/verify-dist.mjs 9 декабря 2026: «Mode: anonymous public URL», ошибок страницы нет).
Прежний адрес https://qadam-qoldau-lab.workspace-372394.chatgpt.site команда публиковала раньше (в материалах 1.1). Из этого репозитория он не обновляется; какая версия там сейчас — [ЗАПОЛНИТЬ КОМАНДЕ: проверить и указать].
