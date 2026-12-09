// Сегодня: что мне делать. Сверху — 4 цифры (ждут тебя, кого ждём, что собирается, запас выходов),
// ниже — карточки задач по шагам, у каждой одна главная кнопка. Сбои и вопросы завода — первыми, красным.
// 08.12: вид «Пульс» по рефу Buffer Home — Никита выбрал из трёх вариантов (Пульс, Неделя по Todoist, Фокус по Trello)
// Экран один для всех: «твой ход» — шаги того, кто вошёл (Никита 07.12: «сервис, а не индивидуальные различия»)
import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, CircleCheck, Lightbulb, Minus, RotateCw, TrendingDown, TrendingUp, TriangleAlert } from 'lucide-react'
import { Page, Section, StageIcon } from '@/components/app/page'
import { Cover } from '@/components/app/cover'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ACTION, COL_OF, firstHook, STATUS, TONE, quote } from '@/lib/stage'
import { useStore } from '../store'
import { dayMinus, daysSince, daysWord, ddmm, fmtX, isMine, NOW, num, plural, SNAP, USERS, whoOf, type Item, type Question, type Stage, isFresh, inFeed, FIT_MIN } from '../data'

// Порядок шагов: что быстрее двигает выход — выше
const ORDER: Stage[] = ['review_nikita', 'review_ivan', 'cover', 'ready', 'check', 'script_nikita', 'script_ivan', 'thoughts', 'production']

function Reply({ q }: { q: Question }) {
  const { act, dispatch } = useStore()
  const [t, setT] = useState('')
  const send = () => act(() => dispatch({ type: 'answer', id: q.id }), 'Ответ ушёл заводу', undefined, { a: 'answer', qid: q.id, text: t.trim() })
  return (
    <div className="mt-4 flex flex-col gap-2">
      <Textarea rows={3} placeholder="Что делаем — своими словами" value={t} onChange={e => setT(e.target.value)} />
      <Button size="lg" className="self-start" disabled={!t.trim()} onClick={send}>Ответить</Button>
    </div>
  )
}

// ---------- данные экрана — одни на все варианты вида ----------
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const addDays = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10) }
const dayLabel = (iso: string, today: string) => iso === today ? 'Сегодня' : iso === addDays(today, 1) ? 'Завтра' : `${WD[new Date(`${iso}T12:00:00`).getDay()]}, ${ddmm(iso)}`
// картинка публикации: обложка, кадр ролика или первый слайд карусели
const thumbOf = (it: Item) => it.cover || it.poster || (it.type === 'post' ? it.files[0] : null) || null
const greet = () => { const h = NOW.getHours(); return h < 5 ? 'Доброй ночи' : h < 12 ? 'Доброе утро' : h < 18 ? 'Добрый день' : 'Добрый вечер' }

function useToday() {
  const { s, dispatch, act } = useStore()
  const blocked = new Set(s.questions.flatMap(q => q.blocks))
  const failed = s.items.filter(i => i.failed && !blocked.has(i.id))
  const mineAll = s.items.filter(i => ACTION[i.stage] && !i.failed && isMine(whoOf(i), s.user))
    .sort((a, b) => ORDER.indexOf(a.stage) - ORDER.indexOf(b.stage) || (a.since || '').localeCompare(b.since || ''))
  // идеи — ход Ивана (08.12): Никиту на разбор не зовём; вопросы завода — Никите, у остальных сервер ответ не примет
  const ideas = s.items.filter(i => i.stage === 'idea' && isMine(whoOf(i), s.user)).length
  const questions = s.user === 'nikita' ? s.questions : []
  const fresh = s.cards.filter(isFresh).sort((a, b) => b.x - a.x)
  const running = s.items.filter(i => i.stage === 'production' && !i.failed && whoOf(i) === 'factory')
  const total = failed.length + mineAll.length + questions.length
  const others = s.user === 'nikita' ? 'Ивана' : 'Никиту'
  const waiting = s.items.filter(i => { const w = whoOf(i); return (w === 'nikita' || w === 'ivan') && i.stage !== 'idea' && !isMine(w, s.user) })
    .sort((a, b) => (a.since || '').localeCompare(b.since || ''))
  const oldest = Math.max(0, ...waiting.map(i => daysSince(i.since)))
  const today = SNAP.generated.slice(0, 10)

  // Запас: до какой даты выходы уже стоят в плане
  const dated = s.items.filter(i => i.date && i.stage !== 'published' && i.stage !== 'rejected').map(i => i.date as string).sort()
  const until = dated[dated.length - 1]
  const reserve = until ? Math.round((Date.parse(until) - Date.parse(today)) / 86400000) : 0
  const upcoming = s.items.filter(i => i.date && i.date >= today && i.stage !== 'rejected' && (i.stage !== 'published' || i.date === today))
    .sort((a, b) => (a.date as string).localeCompare(b.date as string))
  const week = Array.from({ length: 7 }, (_, n) => addDays(today, n))
  const covered = week.filter(d => upcoming.some(i => i.date === d)).length

  const retry = (ids: string[]) => {
    for (const id of ids) dispatch({ type: 'patch', id, patch: { failed: undefined, running: 'сборка запущена сейчас (повтор)' } })
  }
  const answer = (q: Question, o: Question['options'][number]) => act(() => {
    dispatch({ type: 'answer', id: q.id })
    if (o.retry) retry(q.blocks)
    else for (const id of q.blocks) dispatch({ type: 'patch', id, patch: { failed: undefined, running: 'ждём сброса кредитов, повторим сами' } })
  }, `Ответ «${o.label}» ушёл заводу`)

  // Шаги одной группы («Черновики — …») сливаем: от Никиты и от Ивана кнопка одна
  const groups: { label: string; stage: Stage; list: Item[] }[] = []
  for (const st of ORDER) {
    const list = mineAll.filter(i => i.stage === st)
    if (!list.length) continue
    const label = ACTION[st]!.group
    const g = groups.find(x => x.label === label)
    if (g) g.list.push(...list)
    else groups.push({ label, stage: st, list })
  }
  return { s, act, failed, mineAll, ideas, questions, fresh, running, total, others, waiting, oldest, today, until, reserve, upcoming, week, covered, retry, answer, groups }
}
type T = ReturnType<typeof useToday>

// ---------- общие куски ----------
function Alarms({ t }: { t: T }) {
  const nav = useNavigate()
  if (!t.questions.length && !t.failed.length) return null
  const alarm = 'rounded-xl border border-destructive/50 bg-destructive/[0.06] p-5'
  const alarmLabel = 'mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-destructive uppercase'
  return (
    <div className="mb-10 grid grid-cols-[repeat(auto-fill,minmax(420px,1fr))] gap-4">
      {t.questions.map(q => {
        const items = q.blocks.map(id => t.s.items.find(i => i.id === id)).filter((i): i is Item => !!i)
        return (
          <section key={q.id} className={alarm}>
            <div className={alarmLabel}><TriangleAlert className="size-4" />Завод стоит</div>
            <p className="text-[17px] leading-snug font-medium">{q.text}</p>
            {items.map(it => <Link key={it.id} className="mt-2 block text-sm text-muted-foreground hover:text-foreground" to={`/p/${it.id}`}>Стоит: {it.title} →</Link>)}
            {q.options.length === 0 && <Reply q={q} />}
            <div className="mt-4 flex flex-wrap gap-2">
              {q.options.map((o, i) => <Button key={o.label} size="lg" variant={i === q.options.length - 1 ? 'default' : 'outline'} onClick={() => t.answer(q, o)}>{o.label}</Button>)}
            </div>
          </section>
        )
      })}
      {t.failed.map(it => (
        <section key={it.id} className={alarm}>
          <div className={alarmLabel}><TriangleAlert className="size-4" />Сборка не дошла</div>
          <p className="text-[17px] leading-snug font-medium">{it.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{it.failed}</p>
          <div className="mt-4 flex gap-2">
            <Button size="lg" onClick={() => t.act(() => t.retry([it.id]), 'Сборка запущена заново')}><RotateCw />Повторить</Button>
            <Button size="lg" variant="outline" onClick={() => nav(`/p/${it.id}`)}>Открыть</Button>
          </div>
        </section>
      ))}
    </div>
  )
}

function Thumb({ it, className }: { it: Item; className?: string }) {
  const img = thumbOf(it)
  const col = COL_OF[it.stage] || 'script'
  if (img) return <img src={img} alt="" loading="lazy" className={cn('object-cover object-top', className)} />
  const hook = firstHook(it.script?.text) || it.hooks?.[0] || it.title
  return (
    <span className={cn('flex flex-col justify-end p-2.5 text-left', TONE[col].soft, className)}>
      <StageIcon col={col} className="mb-1.5 size-4" />
      <span className="line-clamp-4 text-[11px] leading-snug font-semibold text-pretty">{quote(hook)}</span>
    </span>
  )
}

// Строка списка: картинка, название, статус, справа — дата или сколько ждёт
function Row({ it, right, thumb = true }: { it: Item; right?: ReactNode; thumb?: boolean }) {
  const col = COL_OF[it.stage] || 'script'
  return (
    <Link to={`/p/${it.id}`} className="group flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/60">
      {thumb && thumbOf(it) ? <Thumb it={it} className="h-14 w-11 shrink-0 overflow-hidden rounded-md border" />
        : <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', TONE[col].bg)}><StageIcon col={col} className="size-4" /></span>}
      <span className="min-w-0 flex-1">
        <span className="line-clamp-1 text-[15px] font-medium">{it.title}</span>
        <span className={cn('text-xs', TONE[col].text)}>{STATUS[it.stage]}</span>
      </span>
      {right && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{right}</span>}
    </Link>
  )
}

function Panel({ title, count, action, children, className }: { title: ReactNode; count?: number; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn('flex flex-col rounded-xl border bg-card p-5', className)}>
      <div className="mb-3 flex items-center gap-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {count ? <span className="text-sm text-muted-foreground tabular-nums">{count}</span> : null}
        {action && <div className="ml-auto">{action}</div>}
      </div>
      {children}
    </section>
  )
}
const More = ({ to, children }: { to: string; children: ReactNode }) => <Link to={to} className="text-sm text-muted-foreground hover:text-foreground">{children} →</Link>

function Hello({ t, sub }: { t: T; sub?: ReactNode }) {
  return (
    <header className="mb-7">
      <h1 className="text-[32px] leading-tight font-semibold tracking-tight">{greet()}, {USERS[t.s.user].name}</h1>
      <p className="mt-1 text-[15px] text-muted-foreground">{WD_LONG[NOW.getDay()]}, {NOW.getDate()} декабря{sub ? <> · {sub}</> : null}</p>
    </header>
  )
}
const ddmmAge = (it: Item) => { const d = daysSince(it.since); return d ? daysWord(d) : 'сегодня' }
const WD_LONG = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']

// Новые ролики из ленты — обложками (у ленты своя страница разбора)
// Обложки новых роликов и в конце ряда — плитка «Вся лента» того же размера (Никита 08.12: ссылка справа «не связана» с блоком)
function FreshStrip({ t, n = 4 }: { t: T; n?: number }) {
  if (!t.fresh.length) return null
  const all = t.s.cards.filter(c => inFeed(c) && (c.analysis.fit ?? 0) >= FIT_MIN).length
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
      {t.fresh.slice(0, n).map(c => (
        <Link key={c.key} to={`/feed/${encodeURIComponent(c.key)}`} className="group relative aspect-[9/14] overflow-hidden rounded-lg border bg-muted">
          {c.thumb && <Cover c={c} className="size-full transition-transform duration-300 group-hover:scale-[1.03]" />}
          <span className="absolute top-2 right-2 rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground tabular-nums">{fmtX(c.x)}</span>
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-2.5 pt-10 text-sm font-semibold text-white">@{c.account}</span>
        </Link>
      ))}
      <Link to="/feed" className="group flex aspect-[9/14] flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-muted-foreground/40 text-center transition-colors hover:border-link hover:bg-accent">
        <span className="grid size-11 place-items-center rounded-full bg-secondary text-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground"><ArrowRight className="size-5" /></span>
        <span className="font-semibold">Вся лента</span>
        {all > t.fresh.length && <span className="-mt-2 text-sm text-muted-foreground tabular-nums">{all} {plural(all, ['ролик', 'ролика', 'роликов'])}</span>}
      </Link>
    </div>
  )
}

// ---------- как сейчас ----------
function Ring({ value, max, tone, children }: { value: number; max: number; tone: string; children: ReactNode }) {
  const r = 26, c = 2 * Math.PI * r, f = max ? Math.min(1, value / max) : 0
  return (
    <span className="relative grid size-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
        <circle cx="32" cy="32" r={r} fill="none" strokeWidth="5" strokeLinecap="round" className={cn('transition-[stroke-dashoffset] duration-700', tone)}
          strokeDasharray={c} strokeDashoffset={c * (1 - f)} />
      </svg>
      <span className="relative text-[17px] font-semibold tabular-nums">{children}</span>
    </span>
  )
}

function usePulse() {
  const posts = SNAP.own?.posts || []
  const from = dayMinus(7), prevFrom = dayMinus(14)
  const sum = (list: typeof posts, k: 'views' | 'likes') => list.reduce((a, p) => a + (p[k] || 0), 0)
  const cur = posts.filter(p => p.date && p.date > from), prev = posts.filter(p => p.date && p.date > prevFrom && p.date <= from)
  const days = Object.keys(SNAP.own?.daily || {}).sort()
  const fNow = SNAP.own?.followers ?? null
  const fWas = days.length > 1 ? SNAP.own.daily[days[days.length - 2]].followers : null
  return { cur, prev, views: sum(cur, 'views'), viewsPrev: sum(prev, 'views'), likes: sum(cur, 'likes'), likesPrev: sum(prev, 'likes'), fNow, fDelta: fNow != null && fWas != null ? fNow - fWas : null }
}
// Тренд — плашка со стрелкой и числом, пояснение рядом приглушённо (Никита 08.12: «красивые стрелочки для тренда»)
const Delta = ({ d, unit = 'к прошлой неделе' }: { d: number; unit?: string }) => {
  const Icon = d > 0 ? TrendingUp : d < 0 ? TrendingDown : Minus
  return (
    <span className="mt-2 flex items-center gap-2 text-sm">
      <span className={cn('inline-flex h-6 items-center gap-1 rounded-full pr-2 pl-1.5 font-semibold tabular-nums',
        d > 0 ? 'bg-success/15 text-success' : d < 0 ? 'bg-destructive/15 text-destructive' : 'bg-muted text-muted-foreground')}>
        <Icon className="size-4" strokeWidth={2.5} />{d > 0 ? `+${num(d)}` : d < 0 ? `−${num(-d)}` : '0'}
      </span>
      <span className="text-muted-foreground">{d ? unit : 'без изменений'}</span>
    </span>
  )
}

function Pulse({ t }: { t: T }) {
  const p = usePulse()
  const wkTone = t.covered >= 5 ? 'stroke-success' : t.covered >= 3 ? 'stroke-warning' : 'stroke-destructive'
  const stat = 'flex items-center gap-4'
  return (
    <Page>
      <Hello t={t} />
      <Alarms t={t} />
      <div className="mb-8 grid grid-cols-3 divide-x rounded-xl border bg-card">
        <div className={cn(stat, 'p-5')}>
          <Ring value={t.total ? 0 : 1} max={1} tone="stroke-success">{t.total || <CircleCheck className="size-5 text-success" />}</Ring>
          <div><div className="font-semibold">{t.total ? `Ждут тебя: ${t.total}` : 'Твоих дел нет'}</div><div className="text-sm text-muted-foreground">{t.total ? 'ниже по порядку' : 'всё, что ждало тебя, сделано'}</div></div>
        </div>
        <div className={cn(stat, 'p-5')}>
          <Ring value={t.covered} max={7} tone={wkTone}>{t.covered}/7</Ring>
          <div><div className="font-semibold">Неделя закрыта на {t.covered} {plural(t.covered, ['день', 'дня', 'дней'])}</div><div className="text-sm text-muted-foreground">{t.until ? `выходы стоят до ${ddmm(t.until)}` : 'в плане пусто'}</div></div>
        </div>
        <div className={cn(stat, 'p-5')}>
          <Ring value={Math.min(t.oldest, 7)} max={7} tone="stroke-warning">{t.waiting.length}</Ring>
          <div><div className="font-semibold">Ждём {t.others}</div><div className="text-sm text-muted-foreground">{t.waiting.length ? `дольше всех — ${daysWord(t.oldest)}` : 'никого не ждём'}</div></div>
        </div>
      </div>

      <div className="mb-3 flex items-baseline gap-2"><h2 className="text-lg font-semibold">Пульс недели</h2><span className="text-sm text-muted-foreground">@{SNAP.own?.account} · за 7 дней</span></div>
      <div className="mb-8 grid grid-cols-4 gap-4">
        {[['Вышло публикаций', p.cur.length, p.cur.length - p.prev.length], ['Просмотры', p.views, p.views - p.viewsPrev], ['Лайки', p.likes, p.likes - p.likesPrev]].map(([l, v, d]) => (
          <Link key={l as string} to="/monitor" className="flex flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/60">
            <span className="text-sm text-muted-foreground">{l}</span>
            <span className="mt-1 text-[28px] leading-tight font-semibold tabular-nums">{num(v as number)}</span>
            <Delta d={d as number} />
          </Link>
        ))}
        <Link to="/monitor" className="flex flex-col rounded-xl border bg-card p-5 transition-colors hover:border-primary/60">
          <span className="text-sm text-muted-foreground">Подписчики</span>
          <span className="mt-1 text-[28px] leading-tight font-semibold tabular-nums">{num(p.fNow)}</span>
          {p.fDelta != null && <Delta d={p.fDelta} unit="за день" />}
        </Link>
      </div>

      <div className="mb-8 grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-stretch gap-5">
        <Panel title="Ближайшие выходы" count={t.upcoming.length} action={<More to="/plan">План</More>}>
          {t.upcoming.length ? <div className="-mx-2 flex flex-col">{t.upcoming.slice(0, 6).map(it => <Row key={it.id} it={it} right={dayLabel(it.date as string, t.today)} />)}</div>
            : <p className="text-muted-foreground">В плане пусто</p>}
        </Panel>
        {t.mineAll.length ? (
          <Panel title="Твой ход" count={t.mineAll.length}>
            <div className="-mx-2 flex flex-col">{t.mineAll.slice(0, 6).map(it => <Row key={it.id} it={it} right={ddmmAge(it)} />)}</div>
            {t.mineAll.length > 6 && <div className="mt-2"><More to="/board">Ещё {t.mineAll.length - 6} на доске</More></div>}
          </Panel>
        ) : (
          <Panel title={`Ждём ${t.others}`} count={t.waiting.length} action={<More to="/board">Доска</More>}>
            <div className="-mx-2 flex flex-col">{t.waiting.slice(0, 6).map(it => <Row key={it.id} it={it} right={ddmmAge(it)} />)}</div>
          </Panel>
        )}
      </div>

      {t.fresh.length > 0 && <Section title="Новое в ленте" count={t.fresh.length}><FreshStrip t={t} n={6} /></Section>}
      {t.ideas > 0 && (
        <Link to="/ideas" className="flex items-center gap-4 rounded-xl border bg-card p-5 transition-colors hover:border-primary/60">
          <span className="grid size-9 place-items-center rounded-lg bg-st-idea/15 text-st-idea"><Lightbulb className="size-[18px]" /></span>
          <span className="font-semibold">Идеи на отборе · {t.ideas}</span><span className="ml-auto text-sm text-muted-foreground">Разобрать →</span>
        </Link>
      )}
    </Page>
  )
}

// «Сегодня» — вид «Пульс» (Никита 08.12 выбрал из трёх вариантов: A «Пульс», B «Неделя», C «Фокус»; копия до выбора — .tmp/Today-variants-2026-12-08.tsx)
export default function Today() {
  return <Pulse t={useToday()} />
}
