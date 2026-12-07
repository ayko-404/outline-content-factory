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
  // только в вебе
  failed?: string
  running?: string
  fromBot?: string
  coverFix?: string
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
  video: string | null
  in_plan: string | null
  fmt: string          // короткий формат для фильтра: «Говорящая голова», «Анимация»…
  group: string        // подборка: «Рефы Ивана», «Рефы Никиты», «Конкуренты», «Наш аккаунт»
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

interface Snapshot { generated: string; items: Item[]; cards: Card[]; scout: { posts: number; sources: number; last_day: string | null; new_last_day: number }; own: Own }
export const SNAP = snap as unknown as Snapshot
export const NOW = new Date(SNAP.generated.replace(' ', 'T'))

export const STAGES: Record<Stage, { label: string; who: Who; group: number }> = {
  idea: { label: 'Идея на отборе', who: 'nikita', group: 0 },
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
  const who = STAGES[it.stage].who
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
