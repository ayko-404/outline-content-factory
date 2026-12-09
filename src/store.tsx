// Состояние сервиса. Живой режим (VITE_LIVE=1): данные — plan.json на сервере, общий с ботом (bot/web.py);
// решение уходит на сервер через 10 с, пока можно нажать «Отменить». Без него — демо на снимке (разработка).
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react'
import { toast as sonner } from 'sonner'
import {
  initialCards, initialItems, initialQuestions, NOW, SNAP, STAGES,
  type Card, type Item, type Mode, type Question, type Stage, type User,
} from './data'
import { api, ApiError, forget, LIVE, media, takeToken } from './lib/api'

export type { User }
export type Conn = 'ok' | 'down' | 'bot'
// t = -1 — правка ко всему ролику, без секунды
export interface Mark { t: number; v: number; text: string }
export type ToastKind = 'ok' | 'err' | 'bot'
// Решение для сервера — те же действия, что у кнопок бота (bot/web.py → do_act)
export interface Op { a: string; id?: string; stage?: string; text?: string; hook?: number | 'all' | 'own'; key?: string; take?: boolean; qid?: string; date?: string; group?: string; plat?: string; acc?: string }
// «✨ Подкинь идеи» на сервере: by — идёт подбор; done — сколько тем добавлено; error — не вышло
export interface Suggest { by?: string; at?: string; done?: number; error?: string }

interface State {
  loaded: boolean
  authed: boolean
  user: User
  mode: Mode
  conn: Conn
  items: Item[]
  cards: Card[]
  questions: Question[]
  marks: Record<string, Mark[]>
  suggest: Suggest
}

type Action =
  | { type: 'login'; user: User }
  | { type: 'logout' }
  | { type: 'mode'; mode: Mode }
  | { type: 'conn'; conn: Conn }
  | { type: 'patch'; id: string; patch: Partial<Item> }
  | { type: 'addItem'; item: Item }
  | { type: 'removeItem'; id: string }
  | { type: 'card'; key: string; patch: Partial<Card> }
  | { type: 'answer'; id: string }
  | { type: 'mark'; id: string; mark: Mark }
  | { type: 'unmark'; id: string; index: number }
  | { type: 'setMarks'; id: string; marks: Mark[] }
  | { type: 'load'; items: Item[]; cards: Card[]; questions: Question[]; suggest: Suggest }
  | { type: 'suggest'; suggest: Suggest }

const fresh = (mode: Mode) => ({
  items: initialItems(mode), cards: initialCards(mode), questions: initialQuestions(mode), marks: {},
})

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'login': return { ...s, authed: true, user: a.user }
    case 'logout': return { ...s, authed: false }
    case 'mode': return { ...s, mode: a.mode, ...fresh(a.mode) }
    case 'conn': return { ...s, conn: a.conn }
    case 'patch': return { ...s, items: s.items.map(i => (i.id === a.id ? { ...i, ...a.patch } : i)) }
    case 'addItem': return { ...s, items: [...s.items, a.item] }
    case 'removeItem': return { ...s, items: s.items.filter(i => i.id !== a.id) }
    case 'card': return { ...s, cards: s.cards.map(c => (c.key === a.key ? { ...c, ...a.patch } : c)) }
    case 'answer': return { ...s, questions: s.questions.filter(q => q.id !== a.id) }
    case 'mark': return { ...s, marks: { ...s.marks, [a.id]: [...(s.marks[a.id] || []), a.mark].sort((x, y) => x.t - y.t) } }
    case 'unmark': return { ...s, marks: { ...s.marks, [a.id]: (s.marks[a.id] || []).filter((_, i) => i !== a.index) } }
    case 'setMarks': return { ...s, marks: { ...s.marks, [a.id]: a.marks } }
    case 'load': return { ...s, loaded: true, conn: 'ok', items: a.items, cards: a.cards, questions: a.questions, suggest: a.suggest }
    case 'suggest': return { ...s, suggest: a.suggest }
  }
}

// Ролики и кадры с сервера — полными адресами
interface Live { generated: string; items: Item[]; cards: Card[]; questions: Question[]; scout: typeof SNAP.scout; own: typeof SNAP.own; suggest?: Suggest }
function absolutize(d: Live) {
  for (const i of d.items) { i.files = i.files.map(f => media(f) as string); i.cover = media(i.cover); i.poster = media(i.poster); if (i.coverAlt) i.coverAlt = i.coverAlt.map(f => media(f) as string); for (const l of i.build?.looks || []) l.img = media(l.img) }
  for (const c of d.cards) { c.thumb = media(c.thumb); c.video = media(c.video); if (c.slides) c.slides = c.slides.map(f => media(f) as string) }
  for (const p of d.own.posts) p.thumb = media(p.thumb)
  return d
}

const STAMP = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short' }).format(new Date())
const UNDO_MS = 10000

function useStoreValue() {
  const [s, dispatch] = useReducer(reducer, undefined, (): State => LIVE
    ? { loaded: false, authed: !!takeToken(), user: 'nikita', mode: 'now', conn: 'ok', items: [], cards: [], questions: [], marks: {}, suggest: {} }
    : { loaded: true, authed: true, user: 'nikita' as User, mode: 'now' as Mode, conn: 'ok' as Conn, ...fresh('now'), suggest: {} })
  const pending = useRef(0)       // решения в 10-секундном окне — пока они есть, свежие данные не накладываем
  const server = useRef<Record<string, string>>({})   // этапы по последнему ответу сервера (без оптимистичных переходов)
  const etag = useRef<string | null>(null)
  const suggesting = useRef(false)   // шёл подбор идей — по его концу один тост

  // Тост с «Отменить» живёт 10 с: столько бот ждёт, прежде чем отправить Ивану
  // Уведомления — sonner из shadcn/ui. Ошибка — без значка красного текста: рамка, текст чернилами (правило бренда)
  const toast = useCallback((text: string, kind: ToastKind = 'ok', undo?: () => void) => {
    const opts = { duration: undo ? UNDO_MS : 6000, action: undo ? { label: 'Отменить', onClick: undo } : undefined }
    if (kind === 'err') sonner.error(text, opts)
    else sonner(text, opts)
  }, [])

  const logout = useCallback(() => { forget(); etag.current = null; dispatch({ type: 'logout' }) }, [])

  const reload = useCallback(async (force = false) => {
    if (!LIVE || pending.current > 0) return
    try {
      const r = await api<Live>('/api/state', { headers: !force && etag.current ? { 'If-None-Match': etag.current } : {} })
      if (r.status === 304 || !r.data || pending.current > 0) return
      etag.current = r.etag
      const d = absolutize(r.data)
      server.current = Object.fromEntries(d.items.map(i => [i.id, i.stage]))
      Object.assign(SNAP, { generated: d.generated, scout: d.scout, own: d.own })
      NOW.setTime(new Date(d.generated.replace(' ', 'T')).getTime())
      const sg = d.suggest || {}
      if (suggesting.current && !sg.by) {
        if (sg.error) toast('Не получилось подобрать темы. Попробуй ещё раз', 'err')
        else if (sg.done != null) toast(sg.done ? `Добавил ${sg.done} тем в «Идеи»` : 'Новых тем не нашлось')
      }
      suggesting.current = !!sg.by
      dispatch({ type: 'load', items: d.items, cards: d.cards, questions: d.questions, suggest: sg })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return logout()
      dispatch({ type: 'conn', conn: 'down' })
    }
  }, [logout, toast])

  // Пока завод подбирает темы — проверяем каждые 15 с, чтобы новые идеи появились сразу (подбор — около минуты)
  useEffect(() => {
    if (!LIVE || !s.suggest.by) return
    const t = setInterval(() => reload(), 15000)
    return () => clearInterval(t)
  }, [s.suggest.by, reload])

  // Кто вошёл — по ссылке; данные — сразу, раз в минуту, пока вкладка на экране, и при возврате на вкладку
  // (бесплатный ngrok — 20 000 запросов в месяц на всех: при 15 с одна вкладка съедала 240 в час)
  useEffect(() => {
    if (!LIVE || !s.authed) return
    api<{ user: User }>('/api/me').then(r => r.data && dispatch({ type: 'login', user: r.data.user }))
      .catch(e => { if (e instanceof ApiError && e.status === 401) logout(); else dispatch({ type: 'conn', conn: 'down' }) })
    reload(true)
    const t = setInterval(() => { if (document.visibilityState === 'visible' && document.hasFocus()) reload() }, 60000)
    const v = () => { if (document.visibilityState === 'visible') reload() }
    document.addEventListener('visibilitychange', v)
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', v) }
  }, [s.authed, reload, logout])

  const send = useCallback(async (op: Op) => {
    try {
      const r = await api<{ ok: boolean; msg?: string; error?: string }>('/api/act', { method: 'POST', body: JSON.stringify(op) })
      if (r.data?.ok) { if (r.data.msg) toast(r.data.msg) }
      else toast(r.data?.error || 'Не получилось', 'err')
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return logout()
      toast(e instanceof Error ? `${e.message} — решение не сохранено` : 'Не получилось', 'err')
    } finally {
      pending.current = Math.max(0, pending.current - 1)
      reload(true)
    }
  }, [toast, reload, logout])

  // Любое решение идёт через act: без связи не сохраняем, без бота сохраняем и сообщаем позже
  const act = useCallback((fn: () => void, note?: string, undo?: () => void, raw?: Op) => {
    if (s.conn === 'down') { toast('Нет связи — решение не сохранено. Нажми «Повторить» вверху', 'err'); return false }
    // этап по серверу в момент нажатия: сервер не засчитает «Ок» Никиты как «Ок» Ивана (двойной клик, устаревшая вкладка)
    const seen = raw?.id ? server.current[raw.id] ?? s.items.find(i => i.id === raw.id)?.stage : undefined
    const op = raw && seen && !raw.stage ? { ...raw, stage: seen } : raw
    fn()
    if (LIVE && op) {
      pending.current++
      if (!undo) { send(op); if (note) toast(note, 'bot'); return true }
      const timer = setTimeout(() => send(op), UNDO_MS)
      toast(note || 'Сохраняю', 'bot', () => { clearTimeout(timer); pending.current = Math.max(0, pending.current - 1); undo() })
      return true
    }
    if (note) toast(s.conn === 'bot' ? `${note}. Бот не отвечает — сообщим Ивану, когда ответит` : note, 'bot', undo)
    return true
  }, [s.conn, s.items, toast, send])

  // Переход этапа всегда можно отменить 10 с
  const move = useCallback((id: string, stage: Stage, note?: string, extra: Partial<Item> = {}, onUndo?: () => void, op?: Op) => {
    const prev = s.items.find(i => i.id === id)
    if (!prev) return false
    const back: Partial<Item> = { stage: prev.stage, since: prev.since, failed: prev.failed, fromBot: prev.fromBot, running: prev.running, coverFix: prev.coverFix }
    return act(
      () => dispatch({ type: 'patch', id, patch: { stage, since: STAMP, failed: undefined, fromBot: undefined, ...extra } }),
      note || `${id} → ${STAGES[stage].label}`,
      () => { dispatch({ type: 'patch', id, patch: back }); onUndo?.(); toast('Отменено, никому не ушло') },
      op,
    )
  }, [act, s.items, toast])

  const nextId = useCallback(() => {
    const n = Math.max(...s.items.map(i => Number(i.id.replace(/\D/g, '')) || 0)) + 1
    return `i${n}`
  }, [s.items])

  return { s, dispatch, toast, act, move, nextId, reload, logout, stamp: STAMP }
}

type Store = ReturnType<typeof useStoreValue>
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const v = useStoreValue()
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>
}

export function useStore() {
  const v = useContext(Ctx)
  if (!v) throw new Error('StoreProvider')
  return v
}

export function useItem(id: string | undefined) {
  const { s } = useStore()
  return useMemo(() => s.items.find(i => i.id === id), [s.items, id])
}
