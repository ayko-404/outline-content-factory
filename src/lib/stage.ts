// Этапы конвейера для интерфейса: колонка доски, цвет, что сделать на шаге.
// Цвет у этапа один на всех экранах (доска, «Сегодня», публикация) — по нему видно, где ролик.
import { Check, Eye, Factory, FileText, Lightbulb, Send, type LucideIcon } from 'lucide-react'
import type { Stage } from '../data'

export type Col = 'idea' | 'script' | 'build' | 'review' | 'ready' | 'done'

export const COLS: { id: Col; title: string }[] = [
  { id: 'idea', title: 'Идея' },
  { id: 'script', title: 'Сценарий' },
  { id: 'build', title: 'Сборка' },
  { id: 'review', title: 'Проверка' },
  { id: 'ready', title: 'Готово' },
  { id: 'done', title: 'Вышло' },
]

// Иконка этапа вместо цветной точки (Никита 08.12: «там, где вышло, должна быть галочка»)
export const ICON: Record<Col, LucideIcon> = {
  idea: Lightbulb, script: FileText, build: Factory, review: Eye, ready: Send, done: Check,
}

export const COL_OF: Record<Stage, Col | null> = {
  idea: 'idea', thoughts: 'script', writing: 'script', script_nikita: 'script', script_ivan: 'script',
  production: 'build', review_nikita: 'review', review_ivan: 'review', cover: 'review', check: 'review',
  ready: 'ready', published: 'done', rejected: null,
}

// Классы цвета этапа — полными строками, чтобы Tailwind их увидел
export const TONE: Record<Col, { text: string; bg: string; soft: string; dot: string; border: string }> = {
  idea: { text: 'text-st-idea', bg: 'bg-st-idea/15', soft: 'bg-st-idea/[0.06]', dot: 'bg-st-idea', border: 'border-st-idea/30' },
  script: { text: 'text-st-script', bg: 'bg-st-script/15', soft: 'bg-st-script/[0.06]', dot: 'bg-st-script', border: 'border-st-script/30' },
  build: { text: 'text-st-build', bg: 'bg-st-build/15', soft: 'bg-st-build/[0.06]', dot: 'bg-st-build', border: 'border-st-build/30' },
  review: { text: 'text-st-review', bg: 'bg-st-review/15', soft: 'bg-st-review/[0.06]', dot: 'bg-st-review', border: 'border-st-review/30' },
  ready: { text: 'text-st-ready', bg: 'bg-st-ready/15', soft: 'bg-st-ready/[0.06]', dot: 'bg-st-ready', border: 'border-st-ready/30' },
  done: { text: 'text-st-done', bg: 'bg-st-done/15', soft: 'bg-st-done/[0.06]', dot: 'bg-st-done', border: 'border-st-done/30' },
}

// Что сделать тому, чей ход: подпись группы на «Сегодня» и текст главной кнопки
export const ACTION: Partial<Record<Stage, { group: string; button: string }>> = {
  review_nikita: { group: 'Черновики — посмотреть и дать «Ок»', button: 'Смотреть черновик' },
  review_ivan: { group: 'Черновики — посмотреть и дать «Ок»', button: 'Смотреть черновик' },
  cover: { group: 'Обложки — проверить', button: 'Проверить обложку' },
  script_nikita: { group: 'Сценарии — прочитать и дать «Ок»', button: 'Читать сценарий' },
  script_ivan: { group: 'Сценарии — прочитать и дать «Ок»', button: 'Читать сценарий' },
  ready: { group: 'Выложить в Instagram', button: 'Выложить' },
  check: { group: 'Отметить, вышла ли публикация', button: 'Отметить' },
  thoughts: { group: 'Надиктовать мысли к теме', button: 'Надиктовать' },
  // в сборке человек нужен редко: Ивану — выбрать образ, Никите — если сборка не дошла (whoOf)
  production: { group: 'Сборка ждёт тебя', button: 'Открыть' },
}

// Короткий статус на карточке доски
export const STATUS: Record<Stage, string> = {
  idea: 'на отборе', thoughts: 'ждём мысли Ивана', writing: 'завод пишет', script_nikita: 'у Никиты', script_ivan: 'у Ивана',
  production: 'завод собирает', review_nikita: 'черновик у Никиты', review_ivan: 'черновик у Ивана', cover: 'обложка у Никиты',
  check: 'вышла ли?', ready: 'ждёт выкладки', published: 'вышло', rejected: 'не берём',
}

// Первый хук сценария — главное, что видно на карточке без обложки
/** Текст в «ёлочках» без двойных кавычек: хуки в данных бывают уже в кавычках. */
export function quote(t: string): string {
  return `«${t.trim().replace(/^[«"“„']+|[»"”']+$/g, '').trim()}»`
}

export function firstHook(text: string | null | undefined): string | null {
  const m = (text || '').match(/^Хук 1[^:]*:\s*(.+)$/m)
  return m ? m[1].trim() : null
}
