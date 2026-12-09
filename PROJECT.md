# app/ — веб-сервис контент-завода Outline

**Стадия:** вайрфрейм с дизайном (07.12.2026): чистый shadcn/ui, как ui.shadcn.com (тема neutral, Geist), светлая и тёмная темы. Только десктоп от 1280 px. ДС — `ds/CONTRACT.md`.

**Что это:** кликабельные экраны core из `research/ia.md` на настоящих данных бота. Сервера нет: решения живут в памяти вкладки и сбрасываются при перезагрузке. Бот и `plan.json` не трогает.

**Ссылка:** приватный артефакт https://claude.ai/artifact/Mt9b1ocmiyA5sEedxbHQEh (slug `a91aff3e-ff83-477c-a201-940976d5f3d6`). GitHub Pages не годится: там лицо Ивана и материалы клиента.

## Как обновить

```bash
python3 -I app/scripts/snapshot.py      # из корня проекта: plan.json + cards.json → src/data/snapshot.json, медиа → public/media
cd app && npm run build                 # dist/
npx vite preview --host 127.0.0.1 --port 4317   # посмотреть локально; после — остановить
```

Затем опубликовать `dist/` в тот же артефакт: сначала list_files, потом publish_files со slug выше — новые `assets/index-*.js|css`, `index.html`, новые media; старые хэши `assets/` — в `remove`.

Проверка типов перед `deploy_live.sh` (он собирает только vite, без tsc): `cd app && npx tsc -p tsconfig.app.json --noEmit`. Корневой `tsconfig.json` — только ссылки (`files: []`): `npx tsc --noEmit` там ничего не проверяет (09.12 так пропустили `user` вместо `s.user`).

## Устройство

| Файл | Что |
|---|---|
| `src/data.ts` | типы, этапы бота (STAGES), 5 групп доски, режимы демо-панели |
| `src/store.tsx` | состояние: кто вошёл, данные, связь, метки правок; уведомления — sonner; `act()` — без связи не сохраняет |
| `src/App.tsx` | панель прототипа, боковое меню (Sidebar, сворачивается), шапка с хлебными крошками, плашка связи, маршруты (HashRouter) |
| `src/components/ui/` | компоненты shadcn/ui (каталог — `ds/components.md`) |
| `src/components/app/page.tsx` | каркас страниц: Page, PageHeader, Section, Label, Field, StatCard |
| `src/index.css` | тема shadcn neutral из официального реестра (`ds/foundation.md`) |
| `src/lib/theme.ts` | светлая / тёмная тема |
| `src/screens/` | Login, Today, Board, Publication, Ideas, Feed (+ окно разбора), Monitor |

## Панель прототипа (кнопка «Прототип» справа внизу, не часть сервиса)

- **Тема:** светлая / тёмная.
- **Вошёл:** Никита / Иван / Павел — функции у всех одинаковые, меняются имя и «Твой ход».
- **Данные:** «сейчас» — как в боте на момент снимка; «пример» — 🧪 этапы подвинуты, чтобы показать все решения Никиты (черновик i8, обложка i7, упавшая сборка i18, вопрос о кредитах HeyGen из случая 04.12); «пусто» — пустые состояния.
- **Связь:** есть / нет (решения не сохраняются) / бот молчит (сохраняются, Ивану сообщим позже).
- **Иван «Ок» i8 в боте** — что видит веб, когда решение пришло из Telegram.
- **Ссылка устарела** — экран входа.

## Стиль (v4, с 07.12.2026)

Вид по референсу «Вирро» с синим акцентом Outline: тёмно-синий фон, крупные карточки, плашки-цифры с иконкой в цвете, разбор и сценарий блоками, этапы цветом (`src/lib/stage.ts`). Компоненты — shadcn/ui, шрифт Geist. Правила — `ds/CONTRACT.md`, значения — `ds/foundation.md`, компоненты — `ds/components.md`, история — `ds/source.md`.

История за 07.12:
1. Shadcn в токенах Outline — «визуально всё как и было».
2. Чистый shadcn (монохром) и аудит слопа — «нейрослопная фигня», «сделай как на референсе».
3. v4 — по кадрам «Вирро» и доскам из Mobbin. Разбор — `audits/reviews/2026-12-07-redesign-v4.md`. Код v3 — `.tmp/app-src-before-virro-2026-12-07/`.

## Репозиторий

Исходники — https://github.com/ayko-404/outline-content-factory, ветка `main` (с 07.12 репозиторий открытый — решение Никиты, чтобы Иван открывал сервис по ссылке). Сборка — ветка `gh-pages`, ссылка https://ayko-404.github.io/outline-content-factory/ (noindex). Заливка — `bash ~/.claude/skills/prototype/handoff.sh <проект> "что поменялось"` (деплой-ключ `~/.ssh/outline_factory_repo`, настройки `app/handoff.env`).

## Серверная часть (с 07.12.2026)

- **Сервер** — `bot/web.py`, работает внутри процесса бота (служба `outline-zavod-bot`), слушает `127.0.0.1:8790`. Те же `plan.json` и функции, что у кнопок бота: «Ок» на сайте = «Ок» в боте, уведомления людям уходят в Telegram как обычно.
- **Данные** — `GET /api/state` собирает `app/scripts/snapshot.py → build()`; ролики и кадры сжимаются лениво при первом просмотре в `bot/data/web-media/`.
- **Решения** — `POST /api/act`: take, reject, sok (+ выбор хука), sedit, sredo, sself, vok, vedit, cok, cedit, pub, ready, drop, idea, scout, answer. Сайт шлёт решение через 10 с — пока можно «Отменить».
- **Вход** — личная ссылка `…/outline-content-factory/?t=<токен>`; токены — `~/.secrets/outline-web.json` (600), в проект и репозиторий не попадают. Обложку утверждает и на вопросы завода отвечает только Никита.
- **Снаружи** — с 08.12.2026 ngrok с постоянным адресом `https://unsaid-polar-number.ngrok-free.dev` (аккаунт Никиты, authtoken — `~/.config/ngrok/ngrok.yml`, 600; `bot/web_tunnel.py`, служба `bot/systemd/outline-web-tunnel.service`); туннель пишет адрес в `api.json` в ветке `gh-pages`, сайт берёт оттуда. Cloudflare Quick Tunnel отключён: сеть Никиты обрывает соединения с trycloudflare.com (вернуть — `TUNNEL=cloudflare` в службе).
- **Ограничения бесплатного ngrok** (ngrok.com/docs/pricing-limits/free-plan-limits, 08.12.2026): 1 ГБ трафика и 20 000 HTTP-запросов в месяц; страница-предупреждение на GET из браузера без заголовка `ngrok-skip-browser-warning`. Обход: `api.ts` ставит заголовок, видео и картинки идут через service worker `public-live/sw.js`, «Скачать ролик» — запросом в blob; сервер разрешает заголовок и Range в CORS. Опрос — раз в минуту при активной вкладке и при возврате на неё. Расход — dashboard.ngrok.com/usage.
- **Живая сборка** — `VITE_LIVE=1` (без снимка данных и медиа): `bash app/scripts/deploy_live.sh "что поменялось"`. Демо на снимке — обычная сборка, для разработки.
- **Проверка без риска** — прогон на копиях данных с подставным Telegram: пример в истории 07.12 (заглушки generate, cover_job, drive_upload и др.).
