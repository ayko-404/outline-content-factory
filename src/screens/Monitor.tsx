// Монитор: наши посты — «Сводка» и «Динамика», как «Монитор» у «Вирро».
// Сверху — 4 цифры за период; фильтры — одной панелью с подписями групп (Никита 07.12: «можно было в группы объединить»);
// таблица — крупные строки с кадром и цветным типом. Цифры — публичные, из разведки; по дням — own_daily.json с 07.12
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, LabelList, XAxis } from 'recharts'
import { Clapperboard, ExternalLink, Eye, FileText, GalleryHorizontal, Heart, Users } from 'lucide-react'
import { dayMinus, ddmm, int, plural, SNAP, sum, type OwnPost } from '../data'
import { Kpi, Kpis, Page, PageHeader } from '@/components/app/page'
import { ChartContainer, ChartTooltip, type ChartConfig } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'

type Cut = 'posts' | 'rubric' | 'type'
type Unit = [string, string, string]
const PERIODS: [string, string][] = [['7', '7 дней'], ['30', '30 дней'], ['90', '90 дней']]
const CUTS: [Cut, string][] = [['posts', 'По постам'], ['rubric', 'По рубрикам'], ['type', 'По типу']]
const TABS: [string, string][] = [['sum', 'Сводка'], ['dyn', 'Динамика']]
const TYPE = { reel: 'Рилс', post: 'Карусель' }
const TYPE_TONE = { reel: 'bg-st-review/15 text-st-review', post: 'bg-st-idea/15 text-st-idea' }
const NUM = 'text-right text-[15px] tabular-nums'

const avg = (a: (number | null)[]) => { const v = a.filter((x): x is number => x != null); return v.length ? int(sum(v) / v.length) : '—' }
const n0 = (v: number | null) => (v == null ? '—' : int(v))

function Seg({ value, set, opts, label }: { value: string; set: (v: string) => void; opts: [string, string][]; label: string }) {
  return (
    <ToggleGroup type="single" variant="outline" aria-label={label} value={value} onValueChange={v => v && set(v)}>
      {opts.map(([v, l]) => <ToggleGroupItem key={v} value={v} className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{l}</ToggleGroupItem>)}
    </ToggleGroup>
  )
}

const Group = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex flex-col gap-1.5"><span className="text-xs font-medium text-muted-foreground">{label}</span>{children}</div>
)

// Столбики одной серии: одна ось, цвет акцента, подписан только максимум, подсказка при наведении (правила dataviz)
type Row = { key: string; label: string; date: string | null; v: number }
const CFG = { v: { label: 'Значение', color: 'var(--primary)' } } satisfies ChartConfig

function Bars({ title, unit, rows }: { title: string; unit: Unit; rows: Row[] }) {
  const max = rows.reduce((b, r, i) => (r.v > rows[b].v ? i : b), 0)
  const data = rows.map((r, i) => ({ ...r, x: ddmm(r.date), top: i === max ? int(r.v) : '' }))
  return (
    <section className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 font-semibold">{title}</h3>
      {rows.length === 0 ? <p className="text-muted-foreground">За период данных нет</p> : (
        <ChartContainer config={CFG} className="aspect-auto h-56 w-full">
          <BarChart data={data} margin={{ top: 20, left: 4, right: 4 }} accessibilityLayer>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="x" tickLine={false} axisLine={false} tickMargin={8} interval="preserveStartEnd" />
            <ChartTooltip cursor={false} content={({ active, payload }) => {
              const r = active && payload?.[0]?.payload as (Row & { x: string }) | undefined
              if (!r) return null
              return (
                <div className="grid max-w-60 gap-0.5 rounded-lg border bg-popover px-2.5 py-1.5 text-xs text-popover-foreground shadow-xl">
                  <b className="tabular-nums">{int(r.v)} {plural(r.v, unit)}</b>
                  <span className="line-clamp-2">{r.label}</span>
                  <span className="text-muted-foreground">{r.x}</span>
                </div>
              )
            }} />
            <Bar dataKey="v" fill="var(--color-v)" radius={[4, 4, 0, 0]} maxBarSize={40}>
              <LabelList dataKey="top" position="top" offset={6} className="fill-foreground" fontSize={11} />
            </Bar>
          </BarChart>
        </ChartContainer>
      )}
    </section>
  )
}

export default function Monitor() {
  const own = SNAP.own
  const [tab, setTab] = useState('sum')
  const [days, setDays] = useState('30')
  const [cut, setCut] = useState<Cut>('posts')
  const posts = own.posts.filter(p => p.date && p.date >= dayMinus(+days))
  const reels = posts.filter(p => p.type === 'reel')

  const groups = (key: (p: OwnPost) => string) => {
    const m = new Map<string, OwnPost[]>()
    for (const p of posts) m.set(key(p) || 'без рубрики', [...(m.get(key(p) || 'без рубрики') || []), p])
    return [...m].map(([name, ps]) => ({ name, ps })).sort((a, b) => sum(b.ps.map(p => p.likes)) / b.ps.length - sum(a.ps.map(p => p.likes)) / a.ps.length)
  }

  const daysList = Object.keys(own.daily).sort()
  const chrono = [...posts].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
  const total = (k: 'views' | 'likes' | 'comments') => int(sum(posts.map(p => p[k])))

  return (
    <Page>
      <PageHeader title="Монитор" actions={<Seg label="Раздел" value={tab} set={setTab} opts={TABS} />} />

      <Kpis>
        <Kpi icon={Users} tone="blue" label="Подписчики" value={own.followers ?? '—'} sub={`@${own.account}`} />
        <Kpi icon={FileText} tone="violet" label={`Публикаций · ${days} дней`} value={posts.length} sub={`${reels.length} ${plural(reels.length, ['рилс', 'рилса', 'рилсов'])}`} />
        <Kpi icon={Eye} tone="green" label="Просмотры рилсов" value={total('views')} />
        <Kpi icon={Heart} tone="amber" label="Лайки" value={total('likes')} sub={`${total('comments')} ${plural(sum(posts.map(p => p.comments)), ['комментарий', 'комментария', 'комментариев'])}`} />
      </Kpis>

      <div className="mb-6 flex flex-wrap items-end gap-8 rounded-xl border bg-card p-4">
        <Group label="Аккаунт"><span className="flex h-9 items-center rounded-lg border px-3 font-medium">@{own.account} · Instagram</span></Group>
        <Group label="Период"><Seg label="Период" value={days} set={setDays} opts={PERIODS} /></Group>
        {tab === 'sum' && <Group label="Разрез"><Seg label="Разрез" value={cut} set={v => setCut(v as Cut)} opts={CUTS} /></Group>}
      </div>

      {tab === 'sum' && posts.length === 0 && (
        <div className="rounded-xl border bg-card p-8 text-center"><div className="text-lg font-semibold">За {days} дней публикаций нет</div><p className="mt-1 text-muted-foreground">Выбери период длиннее</p></div>
      )}
      {tab === 'sum' && posts.length > 0 && (
        <div className="overflow-hidden rounded-xl border bg-card">
          {cut === 'posts' ? (
            <Table>
              <TableHeader><TableRow className="h-12 bg-muted/60 hover:bg-muted/60">
                <TableHead className="pl-5">Публикация</TableHead><TableHead>Выход</TableHead><TableHead>Рубрика</TableHead>
                <TableHead className={NUM}>Просмотры</TableHead><TableHead className={NUM}>Лайки</TableHead><TableHead className={`${NUM} pr-5`}>Комментарии</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {posts.map(p => (
                  <TableRow key={p.code} className="h-[72px]">
                    <TableCell className="pl-5 whitespace-normal">
                      <div className="flex max-w-[520px] items-center gap-3">
                        {p.thumb ? <img className="h-12 w-9 shrink-0 rounded-md object-cover" src={p.thumb} alt="" />
                          : <span className={cn('flex h-12 w-9 shrink-0 items-center justify-center rounded-md', TYPE_TONE[p.type])}>{p.type === 'post' ? <GalleryHorizontal className="size-4" /> : <Clapperboard className="size-4" />}</span>}
                        <div className="min-w-0">
                          {p.id ? <Link className="line-clamp-2 font-medium hover:text-link" to={`/p/${p.id}`}>{p.title}</Link>
                            : <a className="line-clamp-2 font-medium hover:text-link" href={p.url} target="_blank" rel="noreferrer">{p.title} <ExternalLink className="inline size-3.5 align-[-2px] text-muted-foreground" /></a>}
                          <span className={cn('mt-1 inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium', TYPE_TONE[p.type])}>{TYPE[p.type]}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className="text-[15px] tabular-nums">{ddmm(p.date)}</TableCell>
                    <TableCell className="text-muted-foreground">{p.rubric || '—'}</TableCell>
                    <TableCell className={NUM}>{n0(p.views)}</TableCell>
                    <TableCell className={NUM}>{n0(p.likes)}</TableCell>
                    <TableCell className={`${NUM} pr-5`}>{n0(p.comments)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="h-14 font-semibold"><TableCell className="pl-5" colSpan={3}>Итого · {posts.length} {plural(posts.length, ['публикация', 'публикации', 'публикаций'])}</TableCell>
                  <TableCell className={NUM}>{total('views')}</TableCell><TableCell className={NUM}>{total('likes')}</TableCell><TableCell className={`${NUM} pr-5`}>{total('comments')}</TableCell></TableRow>
                <TableRow className="h-12 text-muted-foreground"><TableCell className="pl-5 font-normal" colSpan={3}>В среднем на публикацию</TableCell>
                  <TableCell className={NUM}>{avg(reels.map(p => p.views))}</TableCell><TableCell className={NUM}>{avg(posts.map(p => p.likes))}</TableCell><TableCell className={`${NUM} pr-5`}>{avg(posts.map(p => p.comments))}</TableCell></TableRow>
              </TableFooter>
            </Table>
          ) : (
            <Table>
              <TableHeader><TableRow className="h-12 bg-muted/60 hover:bg-muted/60">
                <TableHead className="pl-5">{cut === 'rubric' ? 'Рубрика' : 'Тип'}</TableHead><TableHead className={NUM}>Публикаций</TableHead><TableHead className={NUM}>Просмотры</TableHead>
                <TableHead className={NUM}>Лайки</TableHead><TableHead className={NUM}>Комментарии</TableHead><TableHead className={`${NUM} pr-5`}>Лайков в среднем</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {groups(p => (cut === 'rubric' ? p.rubric : TYPE[p.type])).map(g => (
                  <TableRow key={g.name} className="h-14">
                    <TableCell className="pl-5 text-[15px] font-medium">{g.name}</TableCell>
                    <TableCell className={NUM}>{g.ps.length}</TableCell>
                    <TableCell className={NUM}>{int(sum(g.ps.map(p => p.views)))}</TableCell>
                    <TableCell className={NUM}>{int(sum(g.ps.map(p => p.likes)))}</TableCell>
                    <TableCell className={NUM}>{int(sum(g.ps.map(p => p.comments)))}</TableCell>
                    <TableCell className={`${NUM} pr-5`}>{avg(g.ps.map(p => p.likes))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow className="h-14 font-semibold"><TableCell className="pl-5">Итого</TableCell><TableCell className={NUM}>{posts.length}</TableCell><TableCell className={NUM}>{total('views')}</TableCell>
                  <TableCell className={NUM}>{total('likes')}</TableCell><TableCell className={NUM}>{total('comments')}</TableCell><TableCell className={`${NUM} pr-5`}>{avg(posts.map(p => p.likes))}</TableCell></TableRow>
              </TableFooter>
            </Table>
          )}
        </div>
      )}

      {tab === 'dyn' && (
        <>
          <h2 className="mb-4 text-lg font-semibold">Рост по дням</h2>
          {daysList.length < 2 ? (
            <div className="mb-10 rounded-xl border bg-card p-6"><div className="font-semibold">График появится завтра</div><p className="mt-1 text-muted-foreground">Нужны хотя бы две точки — первая записана {ddmm(daysList[0] || own.checked)}</p></div>
          ) : (
            <div className="mb-10 grid grid-cols-3 gap-4">
              {(['followers', 'likes', 'views'] as const).map(k => (
                <Bars key={k} title={k === 'followers' ? 'Подписчики' : k === 'likes' ? 'Лайки' : 'Просмотры рилсов'}
                  unit={k === 'followers' ? ['подписчик', 'подписчика', 'подписчиков'] : k === 'likes' ? ['лайк', 'лайка', 'лайков'] : ['просмотр', 'просмотра', 'просмотров']}
                  rows={daysList.filter(d => d >= dayMinus(+days)).map(d => ({ key: d, label: `на ${ddmm(d)}`, date: d,
                    v: k === 'followers' ? own.daily[d].followers || 0 : sum(Object.values(own.daily[d].posts).map(p => p[k])) }))} />
              ))}
            </div>
          )}
          <h2 className="mb-4 text-lg font-semibold">По дате выхода</h2>
          <div className="grid grid-cols-2 gap-4">
            <Bars title="Лайки на публикацию" unit={['лайк', 'лайка', 'лайков']}
              rows={chrono.map(p => ({ key: p.code, label: p.title, date: p.date, v: p.likes || 0 }))} />
            <Bars title="Просмотры рилсов" unit={['просмотр', 'просмотра', 'просмотров']}
              rows={chrono.filter(p => p.type === 'reel' && p.views != null).map(p => ({ key: p.code, label: p.title, date: p.date, v: p.views || 0 }))} />
          </div>
        </>
      )}
    </Page>
  )
}
