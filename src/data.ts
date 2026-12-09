// Данные вайрфрейма: снимок бота (app/scripts/snapshot.py) + правила этапов из bot.py
import snap from './data/snapshot.json'

export type Stage =
  | 'idea' | 'thoughts' | 'writing' | 'script_nikita' | 'script_ivan' | 'production'
  | 'review_nikita' | 'review_ivan' | 'cover' | 'check' | 'ready' | 'published' | 'rejected'

export type Who = 'nikita' | 'ivan' | 'factory' | null

export interface Script { v: number | null; text: string; engine: string | null; note: string; hand?: number }

export interface Item {
  id: string
  title: string
  stage: Stage
  date: string | null
  type: string
  codeword: string | null
  caption: string | null
  hooks: string[] | null
  ab: boolean | null
  scout: string | null
  source: string | null
  text: string | null
  rubric: string
  fmt: string
  script: Script | null
  log: string[]
  since: string | null
  files: string[]
  cover: string | null
  poster?: string | null
  instagram?: string | null   // ссылка на вышедший пост
  stats?: { likes?: number | null; comments?: number | null; views?: number | null; at?: string } | null
  // только в вебе
  failed?: string
  running?: string
  fromBot?: string
  coverFix?: string
  drive?: string | null        // папка на Диске с исходниками (оригинал ролика, обложка, подпись)
  coverBy?: string | null      // кто одобрил обложку — по журналу (Никита / Иван)
  coverAlt?: string[]          // ещё варианты обложки, которые ушли Ивану
  thoughts?: Thought[]         // мысли к теме (голосом или текстом) — из бота и с сайта
  build?: Build        // только «Сборка»: шаг и кого ждём (сервер, bot/web.py → build_info)
}

// Сборка по шагам (Никита 08.12, реф — шаблон «Контент-база» @valery_alexeev: «видно, на каком этапе и кого ждём»).
// look — Иван выбирает образ (сайт или бот, до 30 мин); queue — в очереди; prep…send — завод; stuck — не дошла, ждём Никиту
export type BuildStep = 'look' | 'queue' | 'prep' | 'voice' | 'twin' | 'edit' | 'qa' | 'send' | 'stuck'
export interface Build { step: BuildStep; wait: 'ivan' | 'nikita' | 'factory'; until?: string; since?: string | null; kind?: 'build' | 'edit'; looks?: Look[] }
// образ двойника для съёмки: фото-превью, ⭐ — что предлагает завод (соседние ролики в других образах)
export interface Look { key: string; name: string; img: string | null; rec: boolean }
export interface Thought { at: string; who: string; text: string; voice?: boolean }
// Шаги, которые видит человек; prep и send — внутри соседних
export const BUILD_STEPS: { id: BuildStep; label: string }[] = [
  { id: 'voice', label: 'Голос' }, { id: 'twin', label: 'Двойник' }, { id: 'edit', label: 'Монтаж' }, { id: 'qa', label: 'Контроль' },
]
export function buildIndex(b: Build | undefined): number {
  const order: BuildStep[] = ['prep', 'voice', 'twin', 'edit', 'qa', 'send']
  const k = b ? order.indexOf(b.step) : -1
  return b?.step === 'send' ? BUILD_STEPS.length : Math.max(-1, k - 1)
}

export interface Analysis {
  hook?: string; technique?: string; format?: string; why?: string
  fit?: number; idea_title?: string; angle?: string
  // с 07.12: «о чём» и ход ролика (`bot/scout.py`, ENRICH); structure = null — ход по тексту не понять
  summary?: string; structure?: { start?: string; middle?: string; end?: string } | null
}

export interface Card {
  key: string
  account: string
  platform: string
  x: number
  views: number | null
  likes: number | null
  comments: number | null
  date: string | null
  url: string
  status: string
  metric: string | null
  followers: number | null
  caption: string
  transcript: string
  analysis: Analysis
  thumb: string | null
  by?: string | null    // кто отправил в идеи: «Разведка» (сама) или имя
  slides?: string[]     // карусель — все слайды (листать в разборе)
  avatar?: boolean      // thumb — аватар автора: у поста нет картинки (обложку рисует Cover в ленте)
  video: string | null
  in_plan: string | null
  fmt: string          // как снято — из закрытого списка разведки (bot/scout.py SHOTS): «Говорящая голова», «Голова + экран»…
  move: string         // приём — из закрытого списка (MOVES): «Кейс с цифрами», «Разбор ошибки»…
  diy: boolean         // можем снять сами (двойник, экран, карусель) — в интерфейсе не показываем (Никита 08.12: «нафига нужна?»)
  group: string        // подборка: «Рефы Ивана», «Конкуренты», «Наш аккаунт»
  created: string | null // когда разведка нашла выброс
}

// Монитор: наш аккаунт по данным разведки (публичные цифры Instagram)
export interface OwnPost {
  code: string; url: string; date: string | null; type: 'reel' | 'post'
  likes: number | null; comments: number | null; views: number | null
  seen: string; id: string | null; title: string; rubric: string; thumb: string | null
}
export interface Own {
  account: string; followers: number | null; checked: string; posts: OwnPost[]
  daily: Record<string, { followers: number | null; posts: Record<string, { likes: number | null; comments: number | null; views: number | null }> }>
}

// Вопрос завода; blocks — публикации, которые стоят из-за него (показываются в той же карточке)
export interface Question { id: string; text: string; options: { label: string; retry?: boolean }[]; blocks: string[]; demo?: boolean }

// За кем следит разведка (bot/data/scout/watch.json): площадка, аккаунт, пометка, подборка
export interface Watch { plat: 'instagram' | 'telegram'; acc: string; note: string; desc: string; group: string }  // desc — подпись без начала-подборки
interface Snapshot { generated: string; items: Item[]; cards: Card[]; scout: { posts: number; sources: number; last_day: string | null; new_last_day: number; watch?: Watch[] }; own: Own }
export const SNAP = snap as unknown as Snapshot
export const NOW = new Date(SNAP.generated.replace(' ', 'T'))

// Чей ход у публикации: этап + уточнения (образ в сборке — Иван; сборка застряла — Никита; обложки ещё нет — завод)
export function whoOf(it: Item): Who {
  if (it.stage === 'production' && (it.build?.wait === 'ivan' || it.build?.wait === 'nikita')) return it.build.wait
  if (it.stage === 'cover' && (!it.cover || it.coverFix)) return 'factory'
  return STAGES[it.stage].who
}

export const STAGES: Record<Stage, { label: string; who: Who; group: number }> = {
  idea: { label: 'Идея на отборе', who: 'ivan', group: 0 },   // Никита 08.12: «я не эксперт по соцсетям» — темы выбирает Иван
  thoughts: { label: 'Ждём мысли Ивана', who: 'ivan', group: 1 },
  writing: { label: 'Пишем сценарий', who: 'factory', group: 1 },
  script_nikita: { label: 'Сценарий у Никиты', who: 'nikita', group: 1 },
  script_ivan: { label: 'Сценарий у Ивана', who: 'ivan', group: 1 },
  production: { label: 'Собираем', who: 'factory', group: 2 },
  review_nikita: { label: 'Черновик у Никиты', who: 'nikita', group: 3 },
  review_ivan: { label: 'Черновик у Ивана', who: 'ivan', group: 3 },
  cover: { label: 'Обложка у Никиты', who: 'nikita', group: 3 },
  check: { label: 'Проверить, выходила ли', who: 'nikita', group: 3 },
  ready: { label: 'Готово, ждёт выкладки', who: 'ivan', group: 4 },
  published: { label: 'Вышло', who: null, group: 4 },
  rejected: { label: 'Не берём', who: null, group: -1 },
}

export const GROUPS = [
  { title: 'Идеи', hint: 'отбор тем' },
  { title: 'Сценарий', hint: 'мысли, текст, «Ок» Ивана' },
  { title: 'Сборка', hint: 'голос, двойник, монтаж' },
  { title: 'Проверка', hint: 'черновик, обложка' },
  { title: 'Готово и вышло', hint: 'выкладка у Ивана' },
]

// Кто вошёл. Функции у всех одинаковые (Никита 07.12: «хочу сделать сервис, а не индивидуальные различия»);
// от входа зависят только имя в углу и что попадает в «Ждут меня»
export type User = 'nikita' | 'ivan' | 'pavel'
export const USERS: Record<User, { name: string; acc: string }> = {
  nikita: { name: 'Никита', acc: 'Никиту' }, ivan: { name: 'Иван', acc: 'Ивана' }, pavel: { name: 'Павел', acc: 'Павла' },
}
// Шаги Ивана в боте — у роли boss: их видят и Иван, и Павел
export const isMine = (who: Who, user: User) => (who === 'nikita' ? user === 'nikita' : who === 'ivan' ? user !== 'nikita' : false)

// Дни по календарю (МСК, как в журнале бота): с 04.12 по 07.12 — 3 дня
export function daysSince(ts: string | null): number {
  if (!ts) return 0
  const day = (s: string) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10))
  return Math.max(0, Math.round((day(SNAP.generated) - day(ts)) / 86400000))
}

export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return one
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few
  return many
}

export function daysWord(n: number): string {
  const a = n % 10, b = n % 100
  if (a === 1 && b !== 11) return `${n} день`
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return `${n} дня`
  return `${n} дней`
}

// Интерфейс говорит с тем, кто вошёл: свой шаг — «у тебя», «ждёт тебя»
export function stageLabel(stage: Stage, user: User): string {
  const l = STAGES[stage].label
  if (!isMine(STAGES[stage].who, user)) return l
  return l.replace('у Никиты', 'у тебя').replace('у Ивана', 'у тебя').replace('мысли Ивана', user === 'ivan' ? 'твои мысли' : 'мысли Ивана')
}

export function waitLabel(it: Item, user: User): string {
  if (it.stage === 'published') return it.date ? `вышло ${ddmm(it.date)}` : 'вышло'
  const who = whoOf(it)
  if (!who) return ''
  const d = daysSince(it.since)
  const dd = d === 0 ? 'сегодня' : daysWord(d)
  if (who === 'factory') return `у завода · ${dd}`
  const name = isMine(who, user) ? 'тебя' : who === 'ivan' ? 'Ивана' : 'Никиту'
  return `ждёт ${name} · ${dd}`
}

// ×30.7 из бота → ×30,7 везде
export const fmtX = (x: number) => `×${String(x).replace('.', ',')}`
export const commaX = (s: string | null) => (s || '').replace(/×(\d+)\.(\d+)/g, '×$1,$2')

export function ddmm(date: string | null): string {
  if (!date) return '—'
  const [, m, d] = date.split('-')
  return `${d}.${m}`
}

export function hhmm(ts: string | null): string {
  if (!ts) return ''
  const [date, time] = ts.split(' ')
  return daysSince(ts) === 0 ? `сегодня ${time}` : `${ddmm(date)} ${time}`
}

export function num(n: number | null): string {
  if (n == null) return '—'
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace('.', ',')} тыс.`
  return String(n)
}

// Дата N дней назад от снимка, YYYY-MM-DD
export function dayMinus(n: number): string {
  const d = new Date(Date.UTC(+SNAP.generated.slice(0, 4), +SNAP.generated.slice(5, 7) - 1, +SNAP.generated.slice(8, 10)) - n * 86400000)
  return d.toISOString().slice(0, 10)
}

export const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : 0 }
export const sum = (a: (number | null)[]) => a.reduce<number>((t, v) => t + (v || 0), 0)
export const int = (n: number) => Math.round(n).toLocaleString('ru-RU')

export function typeLabel(t: string) { return t === 'post' ? 'Карусель' : 'Рилс' }

export function cardByKey(cards: Card[], key: string | null) { return key ? cards.find(c => c.key === key) : undefined }

// «Как у нас:» и «Почему зашло:» из текста идеи, который пишет разведка
export function ideaLine(text: string | null, label: string): string {
  const line = (text || '').split('\n').find(l => l.startsWith(label))
  return line ? line.slice(label.length).trim() : ''
}

// Начальные данные по режиму демо-панели
export type Mode = 'now' | 'demo' | 'empty'

export function initialItems(mode: Mode): Item[] {
  const items: Item[] = SNAP.items.map(i => ({ ...i }))
  if (mode === 'empty') return items.filter(i => i.stage === 'published' || i.stage === 'ready')
  if (mode === 'now') {
    const i18 = items.find(i => i.id === 'i18')
    if (i18 && i18.stage === 'production') i18.running = 'сборка запущена 07.12 13:48 (повтор)'
    return items
  }
  // 🧪 пример с задачами: настоящие публикации, этапы подвинуты, чтобы показать все решения Никиты
  for (const i of items) {
    if (i.id === 'i8') { i.stage = 'review_nikita'; i.since = '2026-12-07 13:46' }
    if (i.id === 'i7') { i.stage = 'cover'; i.since = '2026-12-07 12:10'; i.date = '2026-12-09' }
    if (i.id === 'i18') {
      i.stage = 'production'; i.since = '2026-12-04 17:47'
      i.failed = 'двойник тела не снят — в HeyGen 3 кредита из 1000, сброс 05.12 19:17 МСК'
    }
    // сборка по шагам: одна идёт (двойник), другая ждёт выбора образа от Ивана
    if (i.id === 'i20') { i.stage = 'production'; i.since = '2026-12-07 20:40'; i.date = '2026-12-10'; i.build = { step: 'twin', wait: 'factory', since: '2026-12-07 20:41', kind: 'build' } }
    if (i.id === 'i31') {
      i.stage = 'production'; i.since = '2026-12-07 21:05'; i.date = '2026-12-11'
      i.build = { step: 'look', wait: 'ivan', until: '21:35', looks: [
        { key: 'c195', name: 'Чёрная футболка · светлая комната', img: 'media/look-c195.jpg', rec: true },
        { key: 'kurtka', name: 'Чёрная куртка · тёмная комната', img: 'media/look-kurtka.jpg', rec: false },
        { key: 'c079cap', name: 'Бордовая кепка · диван', img: 'media/look-c079cap.jpg', rec: false },
      ] }
    }
    // мысли к теме: одна тема ждёт голос Ивана
    if (i.id === 'i53') { i.stage = 'thoughts'; i.since = '2026-12-08 10:20'; i.thoughts = [] }
  }
  return items
}

export function initialCards(mode: Mode): Card[] {
  return mode === 'empty' ? [] : SNAP.cards.map(c => ({ ...c }))
}

export function initialQuestions(mode: Mode): Question[] {
  if (mode !== 'demo') return []
  return [{
    id: 'q1', demo: true, blocks: ['i18'],
    text: 'В HeyGen кончились кредиты: осталось 3 из 1000, сброс 05.12 19:17 МСК. Что делаем?',
    options: [{ label: 'Ждём сброса' }, { label: 'Докупил — повторить', retry: true }],
  }]
}

// Лента вирусных: наш аккаунт в неё не идёт (он в «Мониторе»), новыми считаем только «подходит нам» от 8 (Никита 08.12)
export const FIT_MIN = 8
// Пост без текста и расшифровки разведка не разобрала («Нет исходных данных для темы») — в ленте ему делать нечего
export const inFeed = (c: Card) => c.group !== 'Наш аккаунт' && c.status !== 'own' && !/нет исходных данных/i.test(c.analysis.idea_title || '')
export const isFresh = (c: Card) => inFeed(c) && c.status === 'sent' && !c.in_plan && (c.analysis.fit ?? 0) >= FIT_MIN
