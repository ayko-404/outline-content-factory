// Монитор: наши посты — «Сводка» и «Динамика» (графики — components/app/dyn.tsx, вариант A по рефам Mobbin, 08.12), как «Монитор» у «Вирро».
// Сверху — 4 цифры за период; фильтры — одной панелью с подписями групп (Никита 07.12: «можно было в группы объединить»);
// таблица — крупные строки с кадром и цветным типом. Цифры — публичные, из разведки; по дням — own_daily.json с 07.12
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Clapperboard, ExternalLink, Eye, FileText, GalleryHorizontal, Heart, Users } from 'lucide-react'
import { dayMinus, ddmm, int, plural, SNAP, sum, type OwnPost } from '../data'
import { Kpi, Kpis, Page, PageHeader } from '@/components/app/page'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { cn } from '@/lib/utils'
import { Dynamics } from '@/components/app/dyn'

type Cut = 'posts' | 'rubric' | 'type'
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

      {tab === 'dyn' && <Dynamics own={own} posts={posts} days={+days} />}
    </Page>
  )
}
