// Состояние вайрфрейма: в настоящем сервисе это plan.json на сервере, общий с ботом
import { createContext, useCallback, useContext, useMemo, useReducer, type ReactNode } from 'react'
import { toast as sonner } from 'sonner'
import {
  initialCards, initialItems, initialQuestions, STAGES,
  type Card, type Item, type Mode, type Question, type Stage, type User,
} from './data'

export type { User }
export type Conn = 'ok' | 'down' | 'bot'
// t = -1 — правка ко всему ролику, без секунды
export interface Mark { t: number; v: number; text: string }
export type ToastKind = 'ok' | 'err' | 'bot'

interface State {
  authed: boolean
  user: User
  mode: Mode
  conn: Conn
  items: Item[]
  cards: Card[]
  questions: Question[]
  marks: Record<string, Mark[]>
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
  }
}

const STAMP = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow', dateStyle: 'short', timeStyle: 'short' }).format(new Date())
const UNDO_MS = 10000

function useStoreValue() {
  const [s, dispatch] = useReducer(reducer, undefined, (): State => ({
    authed: true, user: 'nikita' as User, mode: 'now' as Mode, conn: 'ok' as Conn, ...fresh('now'),
  }))

  // Тост с «Отменить» живёт 10 с: столько бот ждёт, прежде чем отправить Ивану
  // Уведомления — sonner из shadcn/ui. Ошибка — без значка красного текста: рамка, текст чернилами (правило бренда)
  const toast = useCallback((text: string, kind: ToastKind = 'ok', undo?: () => void) => {
    const opts = { duration: undo ? UNDO_MS : 6000, action: undo ? { label: 'Отменить', onClick: undo } : undefined }
    if (kind === 'err') sonner.error(text, opts)
    else sonner(text, opts)
  }, [])

  // Любое решение идёт через act: без связи не сохраняем, без бота сохраняем и сообщаем позже
  const act = useCallback((fn: () => void, note?: string, undo?: () => void) => {
    if (s.conn === 'down') { toast('Нет связи — решение не сохранено. Нажми «Повторить» вверху', 'err'); return false }
    fn()
    if (note) toast(s.conn === 'bot' ? `${note}. Бот не отвечает — сообщим Ивану, когда ответит` : note, 'bot', undo)
    return true
  }, [s.conn, toast])

  // Переход этапа всегда можно отменить 10 с
  const move = useCallback((id: string, stage: Stage, note?: string, extra: Partial<Item> = {}, onUndo?: () => void) => {
    const prev = s.items.find(i => i.id === id)
    if (!prev) return false
    const back: Partial<Item> = { stage: prev.stage, since: prev.since, failed: prev.failed, fromBot: prev.fromBot, running: prev.running, coverFix: prev.coverFix }
    return act(
      () => dispatch({ type: 'patch', id, patch: { stage, since: STAMP, failed: undefined, fromBot: undefined, ...extra } }),
      note || `${id} → ${STAGES[stage].label}`,
      () => { dispatch({ type: 'patch', id, patch: back }); onUndo?.(); toast('Отменено, никому не ушло') },
    )
  }, [act, s.items, toast])

  const nextId = useCallback(() => {
    const n = Math.max(...s.items.map(i => Number(i.id.replace(/\D/g, '')) || 0)) + 1
    return `i${n}`
  }, [s.items])

  return { s, dispatch, toast, act, move, nextId, stamp: STAMP }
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
