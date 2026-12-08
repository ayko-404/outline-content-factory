// Лента вирусных — как у «Вирро» (Никита 07.12: «крупные карточки шли друг за другом, без разделений»):
// 4 плашки с иконками, фильтры одной строкой, сетка вертикальных обложек. На обложке — просмотры, ×N, автор, хук;
// под ней — полоса «Подходит нам» цветом и решение. Решённые не прячем отдельно — они тише и стоят после новых.
// Окно «Анализ от ИИ» — блоками с подписью, как у «Вирро». Данные — разведка бота
import { useState } from 'react'
import { quote } from '@/lib/stage'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Clapperboard, ExternalLink, Eye, FileText, Flame, Heart, Lightbulb, MousePointerClick, Play, Sparkles, TrendingUp, Zap } from 'lucide-react'
import { useStore } from '../store'
import { dayMinus, daysSince, ddmm, fmtX, median, num, plural, SNAP, type Card as CardT, type Item } from '../data'
import { Block, Kpi, Kpis as KpiRow, Page, PageHeader, StageChip } from '@/components/app/page'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

// Сколько дней ролику: «сегодня», «вчера», «9 дн.»
const age = (c: CardT) => { const n = daysSince(c.date); return !c.date ? '' : n === 0 ? 'сегодня' : n === 1 ? 'вчера' : `${n} дн. назад` }
// Хук из разбора; у поста без текста разведка пишет заглушку «— (… отсутствуют)» — её не показываем
const hookOf = (c: CardT) => { const h = (c.analysis.hook || '').trim(); return h && !/^—|отсутству/.test(h) ? h : null }

const DONE: Record<string, string> = { taken: 'В идеях', auto_idea: 'В идеях', skipped: 'Мимо', own: 'Наш ролик', low_fit: 'Не подходит' }
const OWN = 'Наш аккаунт'
const PERIODS: [string, string][] = [['7', '7 дней'], ['30', '30 дней'], ['all', 'Всё время']]
const REACH: [string, string][] = [['0', 'Любой охват'], ['1000', 'от 1 тыс.'], ['10000', 'от 10 тыс.'], ['100000', 'от 100 тыс.']]
const GROUPS = ['Рефы Ивана', 'Рефы Никиты', 'Конкуренты', OWN]
const ALL = 'all'
const isNew = (c: CardT) => c.status === 'sent' && !c.in_plan

function useDecide() {
  const { s, dispatch, act, nextId, stamp, toast } = useStore()
  const undoCard = (c: CardT, itemId?: string) => () => {
    if (itemId) dispatch({ type: 'removeItem', id: itemId })
    dispatch({ type: 'card', key: c.key, patch: { status: c.status, in_plan: c.in_plan } })
    toast('Отменено')
  }
  const toIdeas = (c: CardT) => {
    const a = c.analysis
    const id = nextId()
    const item: Item = {
      id, title: a.idea_title || `Тема по ролику @${c.account}`, stage: 'idea', date: null, type: 'reel', codeword: null,
      caption: null, hooks: null, ab: null, scout: c.key, source: `🔥 разведка · @${c.account} ${fmtX(c.x)}`,
      text: `Из разведки: ${c.url} — ×${c.x} к обычному у автора.\nХук там: «${a.hook || ''}»\nПочему зашло: ${a.why || ''}\nКак у нас: ${a.angle || ''}`,
      rubric: '', fmt: '', script: null, log: [], since: stamp, files: [], cover: null,
    }
    act(() => { dispatch({ type: 'addItem', item }); dispatch({ type: 'card', key: c.key, patch: { status: 'taken', in_plan: id } }) }, 'Тема добавлена в идеи', undoCard(c, id), { a: 'scout', key: c.key, take: true })
  }
  const skip = (c: CardT) => act(() => dispatch({ type: 'card', key: c.key, patch: { status: 'skipped' } }), 'Отмечено «мимо»', undoCard(c), { a: 'scout', key: c.key, take: false })
  return { s, toIdeas, skip }
}

function Decide({ c, big }: { c: CardT; big?: boolean }) {
  const { toIdeas, skip } = useDecide()
  if (c.in_plan) return <Link to="/ideas" state={{ focus: c.in_plan }} onClick={e => e.stopPropagation()}><StageChip col="idea" className="h-8 px-3 text-sm">В идеях →</StageChip></Link>
  if (!isNew(c)) return <span className="inline-flex h-8 items-center rounded-full bg-muted px-3 text-sm text-muted-foreground">{DONE[c.status] || 'Разобрано'}</span>
  return (
    <div className={cn('grid grid-cols-2 gap-2', big && 'w-full max-w-md')} onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}>
      <Button size="lg" onClick={() => toIdeas(c)}>В идеи</Button>
      <Button size="lg" variant="outline" onClick={() => skip(c)}>Мимо</Button>
    </div>
  )
}

// «Подходит нам» — полоса цветом, как Virro Score: зелёная — берём смело, жёлтая — подумать, серая — вряд ли
function Fit({ fit }: { fit?: number }) {
  const f = fit ?? 0
  const tone = f >= 8 ? ['bg-success', 'text-success'] : f >= 6 ? ['bg-warning', 'text-warning'] : ['bg-st-done', 'text-muted-foreground']
  return (
    <div title="Насколько тема подходит Outline — оценка разведки">
      <div className="flex items-baseline justify-between text-sm"><span className="text-muted-foreground">Подходит нам</span><b className={cn('font-semibold tabular-nums', tone[1])}>{fit ?? '—'}/10</b></div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted"><div className={cn('h-full rounded-full', tone[0])} style={{ width: `${f * 10}%` }} /></div>
    </div>
  )
}

const Reach = ({ c }: { c: CardT }) => (c.views
  ? <><Eye className="size-3.5" />{num(c.views)}</>
  : c.likes ? <><Heart className="size-3.5" />{num(c.likes)}</> : null)

function Poster({ c }: { c: CardT }) {
  const nav = useNavigate()
  const h = hookOf(c)
  const open = () => nav(`/feed/${encodeURIComponent(c.key)}`)
  const pill = 'absolute top-3 inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-semibold tabular-nums'
  return (
    <article className={cn('flex flex-col overflow-hidden rounded-xl border bg-card transition-opacity', !isNew(c) && 'opacity-75 hover:opacity-100')}>
      <button onClick={open} className="group relative aspect-[9/14] overflow-hidden text-left" aria-label={`Разбор ролика @${c.account}`}>
        {c.thumb ? (
          <>
            <img className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" src={c.thumb} alt="" loading="lazy" />
            {c.video && <span className="absolute top-1/2 left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white"><Play className="size-6 fill-current" /></span>}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/65 to-transparent p-4 pt-20 text-white">
              <div className="font-semibold">@{c.account}</div>
              <div className="text-xs text-white/90">{age(c)}</div>
              <p className="mt-2 line-clamp-3 text-sm leading-snug">{h ? `«${h}»` : c.analysis.idea_title}</p>
            </div>
          </>
        ) : (
          // Поста без кадра — обложкой становится его текст: хук или тема
          <div className="flex size-full flex-col bg-muted p-4 pt-14">
            <div className="font-semibold">@{c.account}</div>
            <div className="text-xs text-muted-foreground">{c.platform === 'telegram' ? 'Telegram' : 'Instagram'} · {age(c)}</div>
            <p className="mt-auto line-clamp-6 text-lg leading-snug font-semibold text-pretty">{h ? `«${h}»` : c.analysis.idea_title}</p>
            {c.analysis.why && <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{c.analysis.why}</p>}
          </div>
        )}
        {(c.views || c.likes) && <span className={cn(pill, 'left-3 bg-black/70 text-white')}><Reach c={c} /></span>}
        <span className={cn(pill, 'right-3 bg-primary text-primary-foreground')} title="Во сколько раз больше обычного у автора">{fmtX(c.x)}</span>
      </button>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <Fit fit={c.analysis.fit} />
        <div className="mt-auto"><Decide c={c} /></div>
      </div>
    </article>
  )
}

function Analysis() {
  const { key } = useParams()
  const { s } = useStore()
  const nav = useNavigate()
  const [more, setMore] = useState(false)
  const c = s.cards.find(x => x.key === decodeURIComponent(key || ''))
  if (!c) return null
  const a = c.analysis
  const h = hookOf(c)
  return (
    <Dialog open onOpenChange={o => { if (!o) nav('/feed') }}>
      <DialogContent onOpenAutoFocus={e => e.preventDefault()} className="grid max-h-[calc(100svh-3rem)] grid-cols-[300px_1fr] gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <div className="flex flex-col gap-3 border-r bg-background p-5">
          <div className="overflow-hidden rounded-lg bg-black">
            {c.video ? <video className="aspect-[9/16] w-full object-cover" src={c.video} poster={c.thumb || undefined} controls autoPlay muted />
              : c.thumb ? <img className="aspect-[9/16] w-full object-cover" src={c.thumb} alt="" />
              : <div className="flex aspect-[9/16] flex-col justify-end bg-muted p-4 text-lg leading-snug font-semibold">{h ? quote(h) : a.idea_title}</div>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[[fmtX(c.x), 'к обычному'], [num(c.views), 'просмотров'], [num(c.likes), 'лайков'], [`${a.fit ?? '—'}/10`, 'подходит нам']].map(([v, l]) => (
              <div key={l} className="rounded-lg border bg-card px-3 py-2">
                <div className="text-lg font-semibold tabular-nums">{v}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
          <Button asChild variant="outline"><a href={c.url} target="_blank" rel="noreferrer"><ExternalLink />Оригинал</a></Button>
        </div>
        <div className="flex max-h-[calc(100svh-3rem)] min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-6 pr-12">
            <div>
              <div className="text-xs font-semibold tracking-[0.12em] text-link uppercase">Анализ от ИИ</div>
              <DialogTitle className="mt-1 text-2xl font-semibold">@{c.account}</DialogTitle>
              <DialogDescription>{c.platform === 'telegram' ? 'Telegram' : 'Instagram'} · {ddmm(c.date)} · {c.group}</DialogDescription>
            </div>
            {h && <Block icon={MousePointerClick} label="Хук" tone="text-link"><p className="text-lg leading-snug font-medium">{quote(h)}</p></Block>}
            {a.summary && <Block icon={FileText} label="О чём">{a.summary}</Block>}
            {a.structure && (
              <Block icon={Clapperboard} label="Структура">
                <div className="flex flex-col gap-2">
                  {a.structure.start && <p><b className="font-semibold">Начало:</b> {a.structure.start}</p>}
                  {a.structure.middle && <p><b className="font-semibold">Развитие:</b> {a.structure.middle}</p>}
                  {a.structure.end && <p><b className="font-semibold">Финал:</b> {a.structure.end}</p>}
                </div>
              </Block>
            )}
            {a.why && <Block icon={Flame} label="Почему залетело" tone="text-warning">{a.why}</Block>}
            {(a.angle || a.idea_title) && (
              <Block icon={Lightbulb} label="Как у нас" tone="text-st-idea">
                {a.idea_title && <p className="mb-1 text-lg font-semibold">{a.idea_title}</p>}
                {a.angle && <p>{a.angle}</p>}
              </Block>
            )}
            {(a.technique || a.format || c.transcript) && (
              <Button variant="ghost" className="self-start text-muted-foreground" onClick={() => setMore(!more)}>
                <Sparkles />{more ? 'Скрыть' : `Ещё: ${[a.technique && 'приём', a.format && 'формат', c.transcript && 'расшифровка'].filter(Boolean).join(', ')}`}
              </Button>
            )}
            {more && a.technique && <Block label="Приём">{a.technique}</Block>}
            {more && a.format && <Block label="Формат">{a.format}</Block>}
            {more && c.transcript && <Block label="Расшифровка"><span className="text-sm text-muted-foreground">{c.transcript}</span></Block>}
          </div>
          <div className="border-t bg-card px-6 py-4"><Decide c={c} big /></div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// Четыре плашки над лентой, как у «Вирро». Считаются по выбросам разведки, наш аккаунт не в счёт
function Kpis({ cards, setFmt }: { cards: CardT[]; setFmt: (f: string) => void }) {
  const nav = useNavigate()
  const last = SNAP.scout.last_day
  const theirs = cards.filter(c => c.group !== OWN)
  const today = theirs.filter(c => c.created === last).length
  const week = theirs.filter(c => c.date && c.date >= dayMinus(7))
  const byFmt = new Map<string, number[]>()
  for (const c of week) if (c.fmt && c.fmt !== 'Другое') byFmt.set(c.fmt, [...(byFmt.get(c.fmt) || []), c.x])
  const best = [...byFmt].map(([f, xs]) => ({ f, m: median(xs), n: xs.length })).sort((a, b) => b.m - a.m)[0]
  const top = [...week].filter(c => c.views).sort((a, b) => (b.views || 0) - (a.views || 0))[0]
  return (
    <KpiRow>
      <Kpi icon={Zap} tone="blue" label="Вирусных сегодня" value={today} />
      <Kpi icon={Play} tone="cyan" label="Новых роликов сегодня" value={`+${SNAP.scout.new_last_day}`} />
      <Kpi icon={TrendingUp} tone="amber" label="Лучший формат · 7 дней" small value={best ? best.f : '—'}
        sub={best ? `${fmtX(Math.round(best.m * 10) / 10)} к обычному · ${best.n} ${plural(best.n, ['ролик', 'ролика', 'роликов'])}` : undefined}
        onClick={best ? () => setFmt(best.f) : undefined} />
      <Kpi icon={Eye} tone="green" label="Максимальный охват · 7 дней" value={top ? num(top.views) : '—'} sub={top ? `@${top.account}` : undefined}
        onClick={top ? () => nav(`/feed/${encodeURIComponent(top.key)}`) : undefined} />
    </KpiRow>
  )
}

function Filter({ value, set, opts, label }: { value: string; set: (v: string) => void; opts: [string, string][]; label: string }) {
  return (
    <Select value={value} onValueChange={set}>
      <SelectTrigger aria-label={label} className="h-10 min-w-44 bg-card text-[15px]"><SelectValue /></SelectTrigger>
      <SelectContent position="popper" align="start">{opts.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}</SelectContent>
    </Select>
  )
}

export default function Feed() {
  const { s } = useStore()
  const [period, setPeriod] = useState('30')
  const [fmt, setFmt] = useState(ALL)
  const [grp, setGrp] = useState(ALL)
  const [reach, setReach] = useState('0')
  const fmts = [...new Set(s.cards.map(c => c.fmt).filter(Boolean))].sort((a, b) => (a === 'Другое' ? 1 : b === 'Другое' ? -1 : a.localeCompare(b)))
  const pass = (c: CardT) => (period === 'all' || (!!c.date && c.date >= dayMinus(+period)))
    && (fmt === ALL || c.fmt === fmt) && (grp === ALL || c.group === grp) && (c.views || 0) >= +reach
  const filtered = fmt !== ALL || grp !== ALL || reach !== '0' || period !== '30'
  const reset = () => { setPeriod('30'); setFmt(ALL); setGrp(ALL); setReach('0') }
  // Одна лента: сначала новые, внутри — по силе выброса
  const cards = s.cards.filter(pass).sort((a, b) => Number(isNew(b)) - Number(isNew(a)) || b.x - a.x)

  return (
    <Page>
      <PageHeader title="Лента вирусных" />
      {s.cards.length > 0 && <Kpis cards={s.cards} setFmt={setFmt} />}
      {s.cards.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Filter label="Период" value={period} set={setPeriod} opts={PERIODS} />
          <Filter label="Формат" value={fmt} set={setFmt} opts={[[ALL, 'Все форматы'], ...fmts.map(f => [f, f] as [string, string])]} />
          <Filter label="Подборка" value={grp} set={setGrp} opts={[[ALL, 'Все подборки'], ...GROUPS.map(g => [g, g] as [string, string])]} />
          <Filter label="Охват" value={reach} set={setReach} opts={REACH} />
          {filtered && <Button variant="ghost" onClick={reset}>Сбросить</Button>}
        </div>
      )}
      {s.cards.length === 0 && (
        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="text-lg font-semibold">Лента пустая</div>
          <p className="mt-1 text-muted-foreground">Новые ролики появятся завтра утром</p>
        </div>
      )}
      {s.cards.length > 0 && cards.length === 0 && (
        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="text-lg font-semibold">Под фильтры ничего не попало</div>
          <Button size="lg" variant="outline" className="mt-4" onClick={reset}>Сбросить фильтры</Button>
        </div>
      )}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-5">
        {cards.map(c => <Poster key={c.key} c={c} />)}
      </div>
      <Routes><Route path=":key" element={<Analysis />} /></Routes>
    </Page>
  )
}
