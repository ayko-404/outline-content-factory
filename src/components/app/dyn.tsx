// «Монитор → Динамика» — вариант A «Одна большая» (Никита 08.12 выбрал из двух; копия обоих — .tmp/dyn-variants-2026-12-08.tsx).
// Рефы Mobbin: X Analytics, Synthesia, TikTok Studio — плитки-метрики сверху, по выбранной большой график с заливкой;
// по публикациям — столбики с обложками под ними и пунктир «обычно» (Substack: «this post vs your typical post»).
// Правила dataviz: одна серия — без легенды, одна ось, тонкие линии, подсказка при наведении, подписи — цветом текста.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from 'recharts'
import { Clapperboard, Eye, GalleryHorizontal, Heart, Minus, TrendingDown, TrendingUp, Users } from 'lucide-react'
import { ddmm, dayMinus, int, median, plural, sum, type Own, type OwnPost } from '../../data'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { cn } from '@/lib/utils'

// ——— данные ———
export type Metric = 'followers' | 'likes' | 'views'
export type Unit = [string, string, string]
export const UNIT: Record<Metric, Unit> = {
  followers: ['подписчик', 'подписчика', 'подписчиков'], likes: ['лайк', 'лайка', 'лайков'], views: ['просмотр', 'просмотра', 'просмотров'],
}
const TITLE: Record<Metric, string> = { followers: 'Подписчики', likes: 'Лайки', views: 'Просмотры рилсов' }
const ICON = { followers: Users, likes: Heart, views: Eye }

// Рост по дням: разведка видит только 6 последних постов, поэтому у каждого поста берём последнее известное число
// (раньше суммировали только посты из снимка дня — 08.12 лайков выходило «меньше», хотя их стало больше: 222 → 243)
export function daily(own: Own, days: number) {
  const last: Record<string, { likes: number; views: number }> = {}
  return Object.keys(own.daily).sort().map(d => {
    for (const [c, p] of Object.entries(own.daily[d].posts))
      last[c] = { likes: p.likes ?? last[c]?.likes ?? 0, views: p.views ?? last[c]?.views ?? 0 }
    return { d, x: ddmm(d), followers: own.daily[d].followers ?? 0, likes: sum(Object.values(last).map(v => v.likes)), views: sum(Object.values(last).map(v => v.views)) }
  }).filter(r => r.d >= dayMinus(days))
}
type Day = ReturnType<typeof daily>[number]

// ——— общие куски ———
function Trend({ d, unit }: { d: number; unit: string }) {
  const I = d > 0 ? TrendingUp : d < 0 ? TrendingDown : Minus
  return (
    <span className="flex items-center gap-2 text-sm">
      <span className={cn('inline-flex h-6 items-center gap-1 rounded-full pr-2 pl-1.5 font-semibold tabular-nums',
        d > 0 ? 'bg-success/15 text-success' : d < 0 ? 'bg-destructive/15 text-destructive' : 'bg-muted text-muted-foreground')}>
        <I className="size-4" strokeWidth={2.5} />{d > 0 ? `+${int(d)}` : d < 0 ? `−${int(-d)}` : '0'}
      </span>
      <span className="text-muted-foreground">{d ? unit : 'без изменений'}</span>
    </span>
  )
}

const Tip = ({ value, unit, title, sub }: { value: number; unit: Unit; title?: string; sub?: string }) => (
  <div className="grid max-w-64 gap-0.5 rounded-xl border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-xl">
    <b className="text-sm tabular-nums">{int(value)} {plural(value, unit)}</b>
    {title && <span className="line-clamp-2">{title}</span>}
    {sub && <span className="text-muted-foreground">{sub}</span>}
  </div>
)

// Ось Y — от чуть ниже минимума: 70 → 69 подписчиков с нуля выглядят одинаково
const domain = (rows: Day[], k: Metric): [number, number] => {
  const v = rows.map(r => r[k]); const lo = Math.min(...v), hi = Math.max(...v), pad = Math.max(1, Math.round((hi - lo) * 0.25))
  return [Math.max(0, lo - pad), hi + pad]
}

function AreaLine({ rows, k, id, className, axes = true }: { rows: Day[]; k: Metric; id: string; className?: string; axes?: boolean }) {
  const cfg = { [k]: { label: TITLE[k], color: 'var(--primary)' } } satisfies ChartConfig
  return (
    <ChartContainer config={cfg} className={cn('aspect-auto w-full', className)}>
      <AreaChart data={rows} margin={axes ? { top: 12, left: 0, right: 12, bottom: 0 } : { top: 8, left: 0, right: 0, bottom: 0 }} accessibilityLayer>
        <defs>
          <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.45} />
            <stop offset="100%" stopColor="var(--primary)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {axes && <CartesianGrid vertical={false} strokeDasharray="3 6" />}
        <XAxis dataKey="x" hide={!axes} tickLine={false} axisLine={false} tickMargin={10} padding={{ left: 16, right: 16 }} />
        <YAxis hide={!axes} domain={domain(rows, k)} tickLine={false} axisLine={false} width={44} tickFormatter={v => int(v)} allowDecimals={false} />
        <ChartTooltip cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 4' }} content={({ active, payload }) => {
          const r = active && payload?.[0]?.payload as Day | undefined
          return r ? <Tip value={r[k]} unit={UNIT[k]} sub={`на ${r.x}`} /> : null
        }} />
        <Area dataKey={k} type="monotone" stroke="var(--primary)" strokeWidth={2.5} fill={`url(#${id})`}
          dot={{ r: 4, fill: 'var(--background)', stroke: 'var(--primary)', strokeWidth: 2 }} activeDot={{ r: 6, fill: 'var(--primary)', stroke: 'var(--background)', strokeWidth: 2 }} />
      </AreaChart>
    </ChartContainer>
  )
}

const Cover = ({ p, className }: { p: OwnPost; className?: string }) => p.thumb
  ? <img src={p.thumb} alt="" className={cn('object-cover', className)} />
  : <span className={cn('grid place-items-center bg-muted text-muted-foreground', className)}>{p.type === 'post' ? <GalleryHorizontal className="size-4" /> : <Clapperboard className="size-4" />}</span>

function PostMetric({ value, set }: { value: 'likes' | 'views'; set: (v: 'likes' | 'views') => void }) {
  return (
    <div className="flex rounded-full bg-muted p-0.5">
      {(['likes', 'views'] as const).map(k => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => set(k)} className={cn('h-8 rounded-full px-3.5 text-sm font-medium transition-colors',
          value === k ? 'bg-foreground text-background' : 'text-muted-foreground hover:text-foreground')}>{k === 'likes' ? 'Лайки' : 'Просмотры рилсов'}</button>
      ))}
    </div>
  )
}

const postRows = (posts: OwnPost[], k: 'likes' | 'views') =>
  [...posts].filter(p => (k === 'views' ? p.type === 'reel' && p.views != null : true)).sort((a, b) => (a.date || '').localeCompare(b.date || ''))

export function Dynamics({ own, posts, days }: { own: Own; posts: OwnPost[]; days: number }) {
  const rows = daily(own, days)
  const [k, setK] = useState<Metric>('followers')
  const [pk, setPk] = useState<'likes' | 'views'>('likes')
  const first = rows[0], last = rows[rows.length - 1]
  const pr = postRows(posts, pk)
  const typical = median(pr.map(p => p[pk] || 0))
  const data = pr.map(p => ({ p, v: p[pk] || 0, x: ddmm(p.date) }))
  const cfg = { v: { label: 'Значение', color: 'var(--primary)' } } satisfies ChartConfig
  return (
    <>
      <section className="mb-8 overflow-hidden rounded-xl border bg-card">
        <div className="grid grid-cols-3 divide-x border-b">
          {(['followers', 'likes', 'views'] as Metric[]).map(m => {
            const I = ICON[m]
            return (
              <button key={m} type="button" aria-pressed={k === m} onClick={() => setK(m)} className={cn('relative flex flex-col gap-1.5 p-5 text-left transition-colors',
                k === m ? 'bg-primary/10' : 'hover:bg-foreground/4')}>
                {k === m && <span className="absolute inset-x-0 top-0 h-[3px] bg-primary" />}
                <span className="flex items-center gap-2 text-sm text-muted-foreground"><I className="size-4" />{TITLE[m]}</span>
                <span className="text-[28px] leading-tight font-semibold tabular-nums">{last ? int(last[m]) : '—'}</span>
                {rows.length > 1 && <Trend d={last[m] - first[m]} unit={`с ${first.x}`} />}
              </button>
            )
          })}
        </div>
        <div className="p-5 pt-6">
          {rows.length < 2 ? <p className="text-muted-foreground">График появится, когда будет две точки</p> : <AreaLine rows={rows} k={k} id="dyn-a" className="h-72" />}
        </div>
      </section>

      <section className="rounded-xl border bg-card p-5">
        <div className="mb-5 flex items-center gap-3">
          <h2 className="text-lg font-semibold">По публикациям</h2>
          {pr.length > 0 && <span className="text-sm text-muted-foreground">обычно {int(typical)} {plural(typical, UNIT[pk])}</span>}
          <div className="ml-auto"><PostMetric value={pk} set={setPk} /></div>
        </div>
        {pr.length === 0 ? <p className="text-muted-foreground">За период публикаций нет</p> : (
          <>
            <ChartContainer config={cfg} className="aspect-auto h-64 w-full">
              <BarChart data={data} margin={{ top: 16, left: 0, right: 0, bottom: 0 }} barCategoryGap="22%" accessibilityLayer>
                <defs>
                  <linearGradient id="dyn-a-bar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--primary)" stopOpacity={1} />
                    <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.35} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 6" />
                <YAxis tickLine={false} axisLine={false} width={44} tickFormatter={v => int(v)} allowDecimals={false} />
                <XAxis dataKey="x" hide />
                <ReferenceLine y={typical} stroke="var(--muted-foreground)" strokeDasharray="5 5" />
                <ChartTooltip cursor={{ fill: 'var(--foreground)', fillOpacity: 0.05 }} content={({ active, payload }) => {
                  const r = active && payload?.[0]?.payload as { p: OwnPost; v: number; x: string } | undefined
                  return r ? <Tip value={r.v} unit={UNIT[pk]} title={r.p.title} sub={`вышло ${r.x} · ${r.v >= typical ? `×${(r.v / (typical || 1)).toFixed(1).replace('.', ',')} к обычному` : 'ниже обычного'}`} /> : null
                }} />
                <Bar dataKey="v" fill="url(#dyn-a-bar)" radius={[6, 6, 2, 2]} maxBarSize={56} />
              </BarChart>
            </ChartContainer>
            {/* обложки под столбиками — та же сетка, что у графика (ось Y 44px слева) */}
            <div className="mt-3 grid gap-[2%] pl-[44px]" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
              {data.map(r => {
                const body = <><Cover p={r.p} className="mx-auto h-14 w-10 rounded-md ring-1 ring-border" /><span className="mt-1.5 block text-center text-xs text-muted-foreground tabular-nums">{r.x}</span></>
                return r.p.id ? <Link key={r.p.code} to={`/p/${r.p.id}`} title={r.p.title} className="hover:opacity-80">{body}</Link>
                  : <a key={r.p.code} href={r.p.url} target="_blank" rel="noreferrer" title={r.p.title} className="hover:opacity-80">{body}</a>
              })}
            </div>
          </>
        )}
      </section>
    </>
  )
}
