// Доска: шесть этапов конвейера, у каждого свой цвет (Никита 07.12: «всё сливается, нужны цветовые индикации»).
// Колонка — цветная подложка и плашка со счётчиком, как в Slack Lists, Height, Airtable (Mobbin).
// 08.12 (Никита): у всей колонки своя приглушённая подложка цвета этапа; полоса прокрутки — тонкая и только при наведении
// Карточка: обложка, тема, чей ход. «Твой ход» — залитая синяя плашка. Решения — на экранах публикации и идей
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCw, TriangleAlert } from 'lucide-react'
import { Page, PageHeader, StageIcon, TurnChip } from '@/components/app/page'
import { BuildBar, buildStatus } from '@/components/app/build'
import { Button } from '@/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { COL_OF, COLS, firstHook, TONE, quote } from '@/lib/stage'
import { useStore } from '../store'
import { cardByKey, daysSince, ddmm, fmtX, isMine, whoOf, type Item } from '../data'
import { Cover } from '@/components/app/cover'

export default function Board() {
  const { s, act, dispatch } = useStore()
  const nav = useNavigate()
  const [only, setOnly] = useState<'all' | 'mine'>('all')
  const [allDone, setAllDone] = useState(false)
  const mineOf = (i: Item) => isMine(whoOf(i), s.user) || !!i.failed
  const visible = s.items.filter(i => COL_OF[i.stage] && (only === 'all' || mineOf(i)))
  const myCount = s.items.filter(i => COL_OF[i.stage] && i.stage !== 'published' && mineOf(i)).length

  const open = (it: Item) => (it.stage === 'idea' ? nav('/ideas', { state: { focus: it.id } }) : nav(`/p/${it.id}`))

  const card = (it: Item) => {
    const done = it.stage === 'published'
    const mine = !done && mineOf(it)
    const src = it.stage === 'idea' ? cardByKey(s.cards, it.scout) : undefined   // идея из взлетевшего ролика — его обложка и ×N
    const img = it.cover || it.poster || (it.type === 'post' ? it.files[0] : null)  // карусель — первым слайдом
    const who = whoOf(it)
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
        {img ? <img className={cn('w-12 shrink-0 rounded-md object-cover', it.type === 'post' ? 'aspect-[4/5]' : 'aspect-[9/16]')} src={img} alt="" />
          : src?.thumb ? <Cover c={src} className="aspect-[9/16] w-12 shrink-0 rounded-md" /> : null}
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="line-clamp-3 text-sm leading-snug font-medium">{it.title}</div>
          {hook && it.stage !== 'production' && <div className="line-clamp-2 text-xs text-muted-foreground">{quote(hook)}</div>}
          {src && <div className="truncate text-xs text-muted-foreground" title={`Взлетело у @${src.account}: ${fmtX(src.x)} к обычному`}><b className="font-semibold text-foreground">{fmtX(src.x)}</b> у @{src.account}</div>}
          {it.stage === 'production' && !it.failed && <>
            <div className="text-xs text-muted-foreground">{buildStatus(it.build, s.user)}</div>
            <BuildBar b={it.build} />
          </>}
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

  const lists = COLS.map(c => visible.filter(i => COL_OF[i.stage] === c.id)
    .sort((a, b) => c.id === 'done' ? (b.date || '').localeCompare(a.date || '') : Number(mineOf(b)) - Number(mineOf(a)) || daysSince(b.since) - daysSince(a.since)))

  return (
    <Page className="max-w-none">
      <PageHeader title="Доска" actions={
        <ToggleGroup type="single" variant="outline" aria-label="Что показать" value={only} onValueChange={v => v && setOnly(v as 'all' | 'mine')}>
          <ToggleGroupItem value="all" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Все</ToggleGroupItem>
          <ToggleGroupItem value="mine" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Ждут меня{myCount ? ` · ${myCount}` : ''}</ToggleGroupItem>
        </ToggleGroup>
      } />
      {/* Колонки широкие (Никита 08.12: «слишком узкие»); пустая сжимается в полоску с названием — место отдаём полным */}
      <div className="scroll-thin -mx-1 grid h-[calc(100svh-8.5rem)] gap-3 overflow-x-auto px-1 pb-2" style={{ gridTemplateColumns: lists.map(l => (l.length ? 'minmax(280px,1fr)' : '3.5rem')).join(' ') }}>
        {COLS.map((c, n) => {
          const list = lists[n]
          if (!list.length) return (
            <div key={c.id} className={cn('flex min-h-0 flex-col rounded-xl p-2', TONE[c.id].soft)} title={`${c.title}: пусто`}>
              <div className={cn('flex flex-col items-center gap-3 rounded-lg px-1 py-3.5', TONE[c.id].bg)}>
                <StageIcon col={c.id} className="size-4" />
                <span className={cn('text-sm font-semibold tabular-nums', TONE[c.id].text)}>0</span>
                <span className={cn('text-[15px] font-semibold [writing-mode:vertical-rl]', TONE[c.id].text)}>{c.title}</span>
              </div>
            </div>
          )
          return (
            <div key={c.id} className={cn('flex min-h-0 min-w-0 flex-col gap-2 rounded-xl p-2', TONE[c.id].soft)}>
              <div className={cn('flex h-11 shrink-0 items-center gap-2 rounded-lg px-3', TONE[c.id].bg)}>
                <StageIcon col={c.id} className="size-4" />
                <span className={cn('text-[15px] font-semibold', TONE[c.id].text)}>{c.title}</span>
                <span className={cn('ml-auto text-sm font-semibold tabular-nums', TONE[c.id].text)}>{list.length}</span>
              </div>
              <div className="scroll-quiet -mx-1 flex min-h-0 flex-col gap-2 overflow-y-auto px-1 pt-0.5 pb-6 [mask-image:linear-gradient(to_bottom,black_calc(100%-1.5rem),transparent)]">
                {(c.id === 'done' && !allDone ? list.slice(0, 5) : list).map(card)}
                {c.id === 'done' && list.length > 5 && (
                  <Button variant="ghost" className="text-muted-foreground" onClick={() => setAllDone(!allDone)}>{allDone ? 'Свернуть' : `Ещё ${list.length - 5}`}</Button>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </Page>
  )
}
