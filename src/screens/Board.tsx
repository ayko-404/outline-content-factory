// Доска: шесть этапов конвейера, у каждого свой цвет (Никита 07.12: «всё сливается, нужны цветовые индикации»).
// Колонка — цветная подложка и плашка со счётчиком, как в Slack Lists, Height, Airtable (Mobbin).
// Карточка: обложка, тема, чей ход. «Твой ход» — залитая синяя плашка. Решения — на экранах публикации и идей
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Page, PageHeader, TurnChip } from '@/components/app/page'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { COL_OF, COLS, firstHook, TONE, quote } from '@/lib/stage'
import { useStore } from '../store'
import { daysSince, ddmm, isMine, STAGES, type Item } from '../data'

export default function Board() {
  const { s, act, dispatch } = useStore()
  const nav = useNavigate()
  const [only, setOnly] = useState<'all' | 'mine'>('all')
  const [allDone, setAllDone] = useState(false)
  const mineOf = (i: Item) => isMine(STAGES[i.stage].who, s.user) || !!i.failed
  const visible = s.items.filter(i => COL_OF[i.stage] && (only === 'all' || mineOf(i)))
  const myCount = s.items.filter(i => COL_OF[i.stage] && i.stage !== 'published' && mineOf(i)).length

  const open = (it: Item) => (it.stage === 'idea' ? nav('/ideas', { state: { focus: it.id } }) : nav(`/p/${it.id}`))

  const card = (it: Item) => {
    const done = it.stage === 'published'
    const mine = !done && mineOf(it)
    const img = it.cover || it.poster
    const who = STAGES[it.stage].who
    const turn = mine ? 'Ждут тебя' : who === 'factory' ? 'Завод' : who === 'ivan' ? 'Ждём Ивана' : who === 'nikita' ? 'Ждём Никиту' : null
    const hook = !img && !done ? firstHook(it.script?.text) : null
    return (
      <div key={it.id} role="link" tabIndex={0} onClick={() => open(it)} onKeyDown={e => { if (e.key === 'Enter') open(it) }}
        className={cn(
          'flex cursor-pointer gap-3 rounded-lg border bg-card p-3 transition-colors hover:border-foreground/25 focus-visible:border-primary focus-visible:outline-none',
          mine && 'border-primary/60',
          it.failed && 'border-destructive/60',
          it.fromBot && 'animate-pulse',
          done && 'opacity-70',
        )}>
        {img && <img className="aspect-[9/16] w-12 shrink-0 rounded-md object-cover" src={img} alt="" />}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="line-clamp-3 text-sm leading-snug font-medium">{it.title}</div>
          {hook && <div className="line-clamp-2 text-xs text-muted-foreground">{quote(hook)}</div>}
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            {it.failed ? <span className="inline-flex items-center gap-1 font-medium text-destructive"><TriangleAlert className="size-3.5" />не собралась</span>
              : turn && !done ? <TurnChip mine={mine}>{turn}</TurnChip> : null}
            {it.date && <span className="ml-auto tabular-nums">{done ? ddmm(it.date) : `выход ${ddmm(it.date)}`}</span>}
          </div>
          {it.failed && (
            <Button size="sm" variant="outline" className="self-start" onClick={e => { e.stopPropagation(); act(() => dispatch({ type: 'patch', id: it.id, patch: { failed: undefined, running: 'сборка запущена сейчас (повтор)' } }), 'Сборка запущена заново') }}><RotateCw />Повторить</Button>
          )}
        </div>
      </div>
    )
  }

  return (
    <Page className="max-w-none">
      <PageHeader title="Доска" actions={
        <ToggleGroup type="single" variant="outline" aria-label="Что показать" value={only} onValueChange={v => v && setOnly(v as 'all' | 'mine')}>
          <ToggleGroupItem value="all" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Все</ToggleGroupItem>
          <ToggleGroupItem value="mine" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Ждут меня{myCount ? ` · ${myCount}` : ''}</ToggleGroupItem>
        </ToggleGroup>
      } />
      <div className="-mx-1 grid h-[calc(100svh-8.5rem)] grid-cols-[repeat(6,minmax(240px,1fr))] gap-3 overflow-x-auto px-1 pb-2">
        {COLS.map(c => {
          const list = visible.filter(i => COL_OF[i.stage] === c.id)
            .sort((a, b) => c.id === 'done' ? (b.date || '').localeCompare(a.date || '') : Number(mineOf(b)) - Number(mineOf(a)) || daysSince(b.since) - daysSince(a.since))
          return (
            <div key={c.id} className="flex min-h-0 min-w-0 flex-col gap-2">
              <div className={cn('flex h-11 shrink-0 items-center gap-2 rounded-lg px-3', TONE[c.id].bg)}>
                <span className={cn('size-2.5 rounded-full', TONE[c.id].dot)} />
                <span className={cn('text-[15px] font-semibold', TONE[c.id].text)}>{c.title}</span>
                <span className={cn('ml-auto text-sm font-semibold tabular-nums', TONE[c.id].text)}>{list.length}</span>
              </div>
              <div className="-mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-2">
                {(c.id === 'done' && !allDone ? list.slice(0, 5) : list).map(card)}
                {c.id === 'done' && list.length > 5 && (
                  <Button variant="ghost" className="text-muted-foreground" onClick={() => setAllDone(!allDone)}>{allDone ? 'Свернуть' : `Ещё ${list.length - 5}`}</Button>
                )}
              </div>
              {list.length === 0 && <div className="rounded-lg border border-dashed px-2 py-6 text-center text-sm text-muted-foreground">пусто</div>}
            </div>
          )
        })}
      </div>
    </Page>
  )
}
