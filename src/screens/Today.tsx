// Сегодня: что мне делать. Сверху — 4 цифры (ждут тебя, кого ждём, что собирается, запас выходов),
// ниже — карточки задач по шагам, у каждой одна главная кнопка. Сбои и вопросы завода — первыми, красным.
// Экран один для всех: «твой ход» — шаги того, кто вошёл (Никита 07.12: «сервис, а не индивидуальные различия»)
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { CalendarCheck, CircleCheck, Clock, Factory, Flame, Lightbulb, MousePointerClick, RotateCw, TriangleAlert } from 'lucide-react'
import { Kpi, Kpis, Page, PageHeader, Section } from '@/components/app/page'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { ACTION, COL_OF, firstHook, TONE, quote } from '@/lib/stage'
import { useStore } from '../store'
import { daysSince, daysWord, ddmm, isMine, NOW, plural, SNAP, STAGES, type Item, type Question, type Stage } from '../data'

// Порядок шагов: что быстрее двигает выход — выше
const ORDER: Stage[] = ['review_nikita', 'review_ivan', 'cover', 'ready', 'check', 'script_nikita', 'script_ivan', 'thoughts']
const BOT = 'https://t.me/outline_zavod_bot'

function TaskCard({ it }: { it: Item }) {
  const nav = useNavigate()
  const col = COL_OF[it.stage] || 'review'
  const img = it.stage === 'cover' ? it.cover : it.poster
  const hook = firstHook(it.script?.text) || it.hooks?.[0] || null
  const body = it.text ? { label: 'Текст ролика', text: it.text } : it.caption ? { label: 'Подпись к посту', text: it.caption } : null
  const d = daysSince(it.since)
  const meta = [
    it.date ? `выход ${ddmm(it.date)}` : '',
    it.stage.startsWith('review') && it.files.length ? `${it.files.length} ${plural(it.files.length, ['версия', 'версии', 'версий'])}` : '',
    d ? `ждёт ${daysWord(d)}` : 'пришло сегодня',
  ].filter(Boolean).join(' · ')
  const go = () => (it.stage === 'thoughts' ? window.open(BOT, '_blank') : nav(`/p/${it.id}`))
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border bg-card">
      {img ? (
        <button onClick={go} className="h-56 overflow-hidden" aria-label={it.title}><img className="size-full object-cover object-top" src={img} alt="" /></button>
      ) : hook ? (
        <button onClick={go} className={cn('flex h-56 flex-col justify-end gap-2 p-5 text-left', TONE[col].soft)}>
          <span className={cn('text-xs font-semibold tracking-[0.08em] uppercase', TONE[col].text)}>Хук</span>
          <span className="line-clamp-4 text-lg leading-snug font-semibold text-pretty">{quote(hook)}</span>
        </button>
      ) : body ? (
        <button onClick={go} className={cn('flex h-56 flex-col justify-end gap-2 p-5 text-left', TONE[col].soft)}>
          <span className={cn('text-xs font-semibold tracking-[0.08em] uppercase', TONE[col].text)}>{body.label}</span>
          <span className="line-clamp-5 text-[15px] leading-relaxed text-pretty">{body.text}</span>
        </button>
      ) : null}
      <div className="flex flex-1 flex-col gap-1.5 p-5">
        {it.rubric && <span className="text-xs text-muted-foreground">{it.rubric}</span>}
        <h3 className="line-clamp-2 text-base leading-snug font-semibold">{it.title}</h3>
        <span className="mb-4 text-sm text-muted-foreground">{meta}</span>
        <Button size="lg" className="mt-auto w-full" onClick={go}>{ACTION[it.stage]?.button || 'Открыть'}</Button>
      </div>
    </article>
  )
}

// Вопрос завода — ответ своими словами, его выполнит Директор (в боте — «✍️ Ответить»)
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

export default function Today() {
  const { s, dispatch, act } = useStore()
  const nav = useNavigate()
  const blocked = new Set(s.questions.flatMap(q => q.blocks))
  const failed = s.items.filter(i => i.failed && !blocked.has(i.id))
  const mineAll = s.items.filter(i => ACTION[i.stage] && !i.failed && isMine(STAGES[i.stage].who, s.user))
  const ideas = s.items.filter(i => i.stage === 'idea').length
  const fresh = s.cards.filter(c => c.status === 'sent' && !c.in_plan).length
  const running = s.items.filter(i => i.stage === 'production' && !i.failed)
  const total = failed.length + mineAll.length + s.questions.length
  const others = s.user === 'nikita' ? 'Ивана' : 'Никиту'
  const waiting = s.items.filter(i => { const w = STAGES[i.stage].who; return (w === 'nikita' || w === 'ivan') && i.stage !== 'idea' && !isMine(w, s.user) })
  const oldest = Math.max(0, ...waiting.map(i => daysSince(i.since)))

  // Запас: до какой даты выходы уже стоят в плане
  const dated = s.items.filter(i => i.date && i.stage !== 'published' && i.stage !== 'rejected').map(i => i.date as string).sort()
  const until = dated[dated.length - 1]
  const reserve = until ? Math.round((Date.parse(until) - Date.parse(SNAP.generated.slice(0, 10))) / 86400000) : 0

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
    const list = mineAll.filter(i => i.stage === st).sort((a, b) => (a.since || '').localeCompare(b.since || ''))
    if (!list.length) continue
    const label = ACTION[st]!.group
    const g = groups.find(x => x.label === label)
    if (g) g.list.push(...list)
    else groups.push({ label, stage: st, list })
  }

  const alarm = 'rounded-xl border border-destructive/50 bg-destructive/[0.06] p-5'
  const alarmLabel = 'mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-destructive uppercase'

  return (
    <Page>
      <PageHeader title={<>Сегодня <span className="font-normal text-muted-foreground">· {NOW.getDate()} декабря</span></>} />

      <Kpis>
        <Kpi icon={MousePointerClick} tone="blue" label="Ждут тебя" value={total} sub={total ? plural(total, ['задача ниже', 'задачи ниже', 'задач ниже']) : undefined} />
        <Kpi icon={Clock} tone="amber" label={`Ждём ${others}`} value={waiting.length} sub={waiting.length ? `дольше всех — ${daysWord(oldest)}` : 'никого не ждём'} onClick={() => nav('/board')} />
        <Kpi icon={Factory} tone="cyan" label="Завод собирает" value={running.length} sub={running[0]?.title || 'сейчас ничего'} onClick={() => nav('/board')} />
        <Kpi icon={CalendarCheck} tone="green" label="Выходы стоят до" value={until ? ddmm(until) : '—'} sub={until ? `запас ${daysWord(reserve)}` : 'в плане пусто'} onClick={() => nav('/board')} />
      </Kpis>

      {(s.questions.length > 0 || failed.length > 0) && (
        <div className="mb-10 grid grid-cols-[repeat(auto-fill,minmax(420px,1fr))] gap-4">
          {s.questions.map(q => {
            const items = q.blocks.map(id => s.items.find(i => i.id === id)).filter((i): i is Item => !!i)
            return (
              <section key={q.id} className={alarm}>
                <div className={alarmLabel}><TriangleAlert className="size-4" />Завод стоит</div>
                <p className="text-[17px] leading-snug font-medium">{q.text}</p>
                {items.map(it => <Link key={it.id} className="mt-2 block text-sm text-muted-foreground hover:text-foreground" to={`/p/${it.id}`}>Стоит: {it.title} →</Link>)}
                {q.options.length === 0 && <Reply q={q} />}
                <div className="mt-4 flex flex-wrap gap-2">
                  {q.options.map((o, i) => <Button key={o.label} size="lg" variant={i === q.options.length - 1 ? 'default' : 'outline'} onClick={() => answer(q, o)}>{o.label}</Button>)}
                </div>
              </section>
            )
          })}
          {failed.map(it => (
            <section key={it.id} className={alarm}>
              <div className={alarmLabel}><TriangleAlert className="size-4" />Сборка не дошла</div>
              <p className="text-[17px] leading-snug font-medium">{it.title}</p>
              <p className="mt-1 text-sm text-muted-foreground">{it.failed}</p>
              <div className="mt-4 flex gap-2">
                <Button size="lg" onClick={() => act(() => retry([it.id]), 'Сборка запущена заново')}><RotateCw />Повторить</Button>
                <Button size="lg" variant="outline" onClick={() => nav(`/p/${it.id}`)}>Открыть</Button>
              </div>
            </section>
          ))}
        </div>
      )}

      {total === 0 && (
        <div className="mb-10 flex items-center gap-4 rounded-xl border bg-card p-6">
          <span className="grid size-11 place-items-center rounded-lg bg-success/15 text-success"><CircleCheck className="size-5" /></span>
          <div>
            <div className="text-lg font-semibold">Срочного нет</div>
            <div className="text-muted-foreground">{until ? `Выходы стоят до ${ddmm(until)}` : 'Выходов в плане нет — самое время взять идею'}</div>
          </div>
          {ideas > 0 && <Button size="lg" className="ml-auto" onClick={() => nav('/ideas')}>Разобрать идеи</Button>}
        </div>
      )}

      {groups.map(g => (
        <Section key={g.label} title={g.label} count={g.list.length} tone={COL_OF[g.stage] || undefined}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">{g.list.map(it => <TaskCard key={it.id} it={it} />)}</div>
        </Section>
      ))}

      {(ideas > 0 || fresh > 0) && (
        <Section title="Когда будет время">
          <Kpis className="mb-0 grid-cols-[repeat(auto-fill,minmax(280px,1fr))]">
            {ideas > 0 && <Kpi icon={Lightbulb} tone="violet" label="Идеи на отборе" value={ideas} sub="Разобрать →" onClick={() => nav('/ideas')} />}
            {fresh > 0 && <Kpi icon={Flame} tone="amber" label="Новые ролики в ленте" value={fresh} sub="Посмотреть →" onClick={() => nav('/feed')} />}
          </Kpis>
        </Section>
      )}
    </Page>
  )
}
