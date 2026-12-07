// Идеи на отборе: крупные карточки, как в ленте «Вирро». Тема, «как у нас», «почему там зашло», кадр оригинала.
// Решение — две равные кнопки внизу: «Берём рилсом» (Ивану уйдёт просьба надиктовать мысли) и «Не берём».
// Только рилсы — карусели выключены (ONLY_REELS, 02.12). Номера тем (i52…) не показываем — Никита 07.12
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ExternalLink, Plus, Sparkles, TrendingUp } from 'lucide-react'
import { useStore } from '../store'
import { cardByKey, commaX, fmtX, ideaLine, type Item } from '../data'
import { Page, PageHeader } from '@/components/app/page'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

function Idea({ it, focus }: { it: Item; focus: boolean }) {
  const { s, move } = useStore()
  const c = cardByKey(s.cards, it.scout)
  const how = ideaLine(it.text, 'Как у нас:')
  const why = ideaLine(it.text, 'Почему зашло:')
  const lead = how || (it.text && it.text !== it.title ? it.text : '')
  const own = !c && it.source?.startsWith('своя')
  const base = !c ? commaX((it.source || '').replace(/^✨\s*/, '')) : ''
  return (
    <article id={`idea-${it.id}`} className={cn('flex flex-col overflow-hidden rounded-xl border bg-card', focus && 'border-primary')}>
      <div className="flex flex-1 gap-5 p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-st-idea">
            {own ? <><Plus className="size-3.5" />своя тема</> : c ? <><TrendingUp className="size-3.5" />из ленты · @{c.account} · {fmtX(c.x)} к обычному</> : <><Sparkles className="size-3.5" />{base || 'подобрал завод'}</>}
          </span>
          <h2 className="text-xl leading-snug font-semibold text-pretty">{it.title}</h2>
          {lead && (
            <div>
              <div className="mb-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Как у нас</div>
              <p className="line-clamp-3 text-[15px] leading-relaxed">{lead}</p>
            </div>
          )}
          {why && (
            <div>
              <div className="mb-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Почему там зашло</div>
              <p className="line-clamp-2 text-[15px] leading-relaxed text-muted-foreground">{why}</p>
            </div>
          )}
        </div>
        {c?.thumb && (
          <Link to={`/feed/${encodeURIComponent(c.key)}`} className="group relative h-fit w-32 shrink-0 overflow-hidden rounded-lg" title="Разбор оригинала">
            <img className="aspect-[9/16] w-full object-cover" src={c.thumb} alt="" />
            <span className="absolute inset-x-0 bottom-0 bg-black/70 py-1.5 text-center text-xs font-medium text-white">Разбор</span>
          </Link>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2 border-t p-4">
        <Button size="lg" onClick={() => move(it.id, 'writing', 'Взяли рилсом — завод напишет сценарий сам', {}, undefined, { a: 'take', id: it.id })}>Берём рилсом</Button>
        <Button size="lg" variant="outline" onClick={() => move(it.id, 'rejected', 'Тема убрана в «Не берём»', {}, undefined, { a: 'reject', id: it.id })}>Не берём</Button>
      </div>
      {c && !c.thumb && (
        <Link className="-mt-2 px-4 pb-3 text-xs text-muted-foreground hover:text-foreground" to={`/feed/${encodeURIComponent(c.key)}`}>Разбор оригинала <ExternalLink className="inline size-3" /></Link>
      )}
    </article>
  )
}

export default function Ideas() {
  const { s, act, dispatch, nextId, stamp, toast } = useStore()
  const loc = useLocation()
  const focus = (loc.state as { focus?: string } | null)?.focus
  const [own, setOwn] = useState<string | null>(null)
  const ideas = s.items.filter(i => i.stage === 'idea').sort((a, b) => (b.since || '').localeCompare(a.since || ''))

  useEffect(() => {
    if (focus) document.getElementById(`idea-${focus}`)?.scrollIntoView({ block: 'center' })
  }, [focus])

  const add = () => {
    const text = (own || '').trim()
    if (!text) return
    const [first, ...rest] = text.split('\n')
    const item: Item = {
      id: nextId(), title: first.slice(0, 90), stage: 'idea', date: null, type: 'reel', codeword: null, caption: null,
      hooks: null, ab: null, scout: null, source: 'своя тема · Никита', text: rest.join('\n'), rubric: '', fmt: '',
      script: null, log: [], since: stamp, files: [], cover: null,
    }
    if (act(() => dispatch({ type: 'addItem', item }), 'Тема добавлена в отбор', () => { dispatch({ type: 'removeItem', id: item.id }); toast('Тема убрана') },
      { a: 'idea', text })) setOwn(null)
  }

  return (
    <Page>
      <PageHeader title="Идеи" count={ideas.length}
        actions={own == null && <Button size="lg" onClick={() => setOwn('')}><Plus />Своя тема</Button>} />

      {own != null && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-primary/50 bg-card p-5">
          <div className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Своя тема</div>
          <Textarea autoFocus rows={3} className="text-[15px]" placeholder="Тема одной строкой. С новой строки — о чём, пример, мысль Ивана" value={own} onChange={e => setOwn(e.target.value)} />
          <div className="flex gap-2">
            <Button size="lg" disabled={!own.trim()} onClick={add}>Добавить в отбор</Button>
            <Button size="lg" variant="ghost" onClick={() => setOwn(null)}>Отмена</Button>
          </div>
        </div>
      )}

      {ideas.length === 0 && (
        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="text-lg font-semibold">Идей на отборе нет</div>
          <p className="mt-1 text-muted-foreground">Возьми ролик из ленты или добавь свою тему</p>
          <div className="mt-5 flex justify-center gap-2">
            <Button size="lg" asChild><Link to="/feed">Открыть ленту</Link></Button>
            <Button size="lg" variant="outline" onClick={() => setOwn('')}><Plus />Своя тема</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-[repeat(auto-fill,minmax(440px,1fr))] gap-5">
        {ideas.map(it => <Idea key={it.id} it={it} focus={focus === it.id} />)}
      </div>
    </Page>
  )
}
