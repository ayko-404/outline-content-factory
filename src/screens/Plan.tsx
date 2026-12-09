// Контент-план: календарь месяца, публикации — на днях выхода; перетащил карточку на другой день — дата выхода поменялась.
// Никита 08.12: «очень нравится функционал по контент-плану, это удобнее, чем даты в тексте». Реф — «Контент-план» шаблона
// «Контент-база» @valery_alexeev: месяц, на карточке этап, снизу «Без даты публикации». Взято только это, вид — наш (ДС shadcn).
// Перенос, как любое решение, отменяется 10 с; прошедшие дни закрыты; вышедшее не двигается
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStore } from '../store'
import { ddmm, isMine, SNAP, whoOf, type Item } from '../data'
import { Page, PageHeader, StageIcon } from '@/components/app/page'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { COL_OF, COLS, TONE } from '@/lib/stage'

const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
const WD_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const MONTH = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь']
const MONTH_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const DAY = 86400000
const FIXED = ['idea', 'published', 'rejected']
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const dow = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay()
const short = (t: string) => (t.length > 40 ? `${t.slice(0, 38)}…` : t)

function Card({ it, onDrag }: { it: Item; onDrag: (id: string | null) => void }) {
  const { s } = useStore()
  const nav = useNavigate()
  const col = COL_OF[it.stage]
  const done = it.stage === 'published'
  const who = whoOf(it)
  const mine = !done && isMine(who, s.user)
  const turn = done ? '' : mine ? 'Ждут тебя' : who === 'ivan' ? 'Ждём Ивана' : who === 'nikita' ? 'Ждём Никиту' : who === 'factory' ? 'завод' : ''
  return (
    <div role="link" tabIndex={0} draggable={!done} title={done ? it.title : `${it.title} — перетащи на другой день`}
      onDragStart={e => { e.dataTransfer.setData('text/plain', it.id); e.dataTransfer.effectAllowed = 'move'; onDrag(it.id) }}
      onDragEnd={() => onDrag(null)}
      onClick={() => nav(`/p/${it.id}`)} onKeyDown={e => { if (e.key === 'Enter') nav(`/p/${it.id}`) }}
      className={cn('flex flex-col gap-1 rounded-md border bg-card p-2 text-left transition-colors hover:border-foreground/25 focus-visible:border-primary focus-visible:outline-none',
        done ? 'cursor-pointer bg-card/60' : 'cursor-grab active:cursor-grabbing', mine && 'border-primary/60')}>
      <span className="line-clamp-2 text-xs leading-snug font-medium">{it.title}</span>
      {col && (
        <span className="flex min-w-0 items-center gap-1.5 text-[11px]">
          <StageIcon col={col} className="size-3" />
          <span className={cn('shrink-0', TONE[col].text)}>{COLS.find(c => c.id === col)?.title}</span>
          <span className={cn('ml-auto truncate', mine ? 'font-medium text-link' : 'text-muted-foreground')}>{turn}</span>
        </span>
      )}
    </div>
  )
}

export default function Plan() {
  const { s, act, dispatch, toast } = useStore()
  const today = SNAP.generated.slice(0, 10)
  const [ym, setYm] = useState(() => [+today.slice(0, 4), +today.slice(5, 7) - 1])
  const [over, setOver] = useState<string | null>(null)
  const [dragging, setDragging] = useState<string | null>(null)
  const [y, m] = ym
  const go = (k: number) => setYm(([yy, mm]) => [yy + Math.floor((mm + k) / 12), (((mm + k) % 12) + 12) % 12])

  // Неделя с понедельника: от понедельника перед 1-м числом до воскресенья после последнего
  const first = Date.UTC(y, m, 1)
  const last = Date.UTC(y, m + 1, 0)
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY
  const end = last + (6 - ((new Date(last).getUTCDay() + 6) % 7)) * DAY
  const days: string[] = []
  for (let t = start; t <= end; t += DAY) days.push(iso(t))

  const active = s.items.filter(i => COL_OF[i.stage] && i.stage !== 'idea')
  const byDay = new Map<string, Item[]>()
  for (const i of active) if (i.date) byDay.set(i.date, [...(byDay.get(i.date) || []), i])
  const undated = active.filter(i => !i.date && !FIXED.includes(i.stage))
    .sort((a, b) => COLS.findIndex(c => c.id === COL_OF[b.stage]) - COLS.findIndex(c => c.id === COL_OF[a.stage]))
  const inMonth = active.filter(i => i.date && i.date.slice(0, 7) === `${y}-${String(m + 1).padStart(2, '0')}`).length

  const setDate = (id: string, d: string) => {
    const it = s.items.find(i => i.id === id)
    if (!it || FIXED.includes(it.stage) || it.date === d) return
    if (d < today) return toast('Раньше сегодняшнего нельзя', 'err')
    const was = it.date
    act(() => dispatch({ type: 'patch', id, patch: { date: d } }), `«${short(it.title)}» — выход ${WD_SHORT[dow(d)]}, ${ddmm(d)}`,
      () => { dispatch({ type: 'patch', id, patch: { date: was } }); toast('Отменено, дата прежняя') }, { a: 'date', id, date: d })
  }

  return (
    <Page className="max-w-none">
      <PageHeader title="Контент-план" count={inMonth} actions={
        <div className="flex items-center gap-2">
          <Button size="lg" variant="outline" className="bg-card" onClick={() => setYm([+today.slice(0, 4), +today.slice(5, 7) - 1])}>Сегодня</Button>
          <Button size="icon-lg" variant="outline" className="bg-card" aria-label="Прошлый месяц" onClick={() => go(-1)}><ChevronLeft /></Button>
          <span className="w-36 text-center text-[17px] font-semibold">{MONTH[m]} {y}</span>
          <Button size="icon-lg" variant="outline" className="bg-card" aria-label="Следующий месяц" onClick={() => go(1)}><ChevronRight /></Button>
        </div>
      } />

      <div className="grid grid-cols-7 gap-1.5">
        {WD.map((w, k) => <div key={w} className={cn('px-1 pb-1 text-xs font-medium uppercase', k > 4 ? 'text-destructive/85' : 'text-muted-foreground')}>{w}</div>)}
        {days.map(d => {
          const out = +d.slice(5, 7) - 1 !== m
          const past = d < today
          const list = (byDay.get(d) || []).sort((a, b) => COLS.findIndex(c => c.id === COL_OF[b.stage]) - COLS.findIndex(c => c.id === COL_OF[a.stage]))
          const target = over === d && dragging && !past
          // выходные — тёплой подложкой и красным числом, как в обычном календаре (Никита 08.12)
          const wknd = dow(d) === 0 || dow(d) === 6
          return (
            <div key={d}
              onDragOver={e => { if (!past && dragging) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== d) setOver(d) } }}
              onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(o => (o === d ? null : o)) }}
              onDrop={e => { e.preventDefault(); setOver(null); setDragging(null); setDate(e.dataTransfer.getData('text/plain'), d) }}
              className={cn('flex min-h-[128px] min-w-0 flex-col gap-1.5 rounded-lg border p-1.5 transition-colors',
                past || out ? cn('border-transparent', wknd ? 'bg-destructive/[0.05]' : 'bg-muted/30') : wknd ? 'border-destructive/15 bg-destructive/[0.06]' : 'bg-card/50',
                dragging && !past && 'border-dashed', target && 'border-solid border-primary bg-primary/10')}>
              <div className="flex items-center gap-1.5 px-0.5">
                <span className={cn('grid size-6 place-items-center rounded-full text-xs font-semibold tabular-nums',
                  d === today ? 'bg-primary text-primary-foreground' : wknd ? (past || out ? 'text-destructive/75' : 'text-destructive') : past || out ? 'text-muted-foreground' : 'text-foreground')}>{+d.slice(8)}</span>
                {(d.endsWith('-01') || d === days[0]) && <span className="text-[11px] text-muted-foreground">{MONTH_GEN[+d.slice(5, 7) - 1]}</span>}
              </div>
              {list.map(it => <Card key={it.id} it={it} onDrag={setDragging} />)}
            </div>
          )
        })}
      </div>

      {undated.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-semibold">Без даты</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(200px,1fr))] gap-2">
            {undated.map(it => <Card key={it.id} it={it} onDrag={setDragging} />)}
          </div>
        </section>
      )}
    </Page>
  )
}
