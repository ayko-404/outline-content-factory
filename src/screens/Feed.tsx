// Лента вирусных — как у «Вирро» (Никита 07.12: «крупные карточки шли друг за другом, без разделений»):
// 4 плашки с иконками, фильтры одной строкой, сетка вертикальных обложек. На обложке — просмотры, ×N, автор, хук;
// под ней — полоса «Подходит нам» цветом и решение. Переключатель «Новые / Все»: по умолчанию — только ждущие решения
// (Никита 08.12: «если взяты в идеи, зачем они в ленте?»), во «Все» — и разобранные с пометкой «В идеях»
// (Никита 08.12: «куда пропала лента, было же больше видео»). Плашки сверху — по всем карточкам от 8/10.
// Формат — два закрытых списка разведки: «как снято» и «приём» (пометку «Снимем сами» убрали — Никита 08.12: «нафига нужна?»)
// Окно «Анализ от ИИ» — блоками с подписью, как у «Вирро». Данные — разведка бота
// «За кем следим» — список разведки и добавление аккаунта по ссылке (в боте — ссылка в чат → «🔭 Следить», 08.12)
import { useEffect, useRef, useState } from 'react'
import { quote } from '@/lib/stage'
import { Link, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { ChevronLeft, ChevronRight, Clapperboard, ExternalLink, GalleryHorizontalEnd, Eye, FileText, Flame, Heart, Lightbulb, MousePointerClick, Play, Plus, Radar, Shapes, Sparkles, Trash2, TrendingUp, Zap } from 'lucide-react'
import { useStore } from '../store'
import { dayMinus, daysSince, ddmm, FIT_MIN, fmtX, inFeed, median, num, plural, SNAP, type Card as CardT, type Item, type Watch } from '../data'
import { LIVE } from '@/lib/api'
import { Block, Kpi, Kpis as KpiRow, Page, PageHeader, StageChip } from '@/components/app/page'
import { Cover } from '@/components/app/cover'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'

// Сколько дней ролику: «сегодня», «вчера», «9 дн.»
const age = (c: CardT) => { const n = daysSince(c.date); return !c.date ? '' : n === 0 ? 'сегодня' : n === 1 ? 'вчера' : `${n} дн. назад` }
// Хук из разбора; у поста без текста разведка пишет заглушку «— (… отсутствуют)» — её не показываем
const hookOf = (c: CardT) => { const h = (c.analysis.hook || '').trim(); return h && !/^—|отсутству/.test(h) ? h : null }

const DONE: Record<string, string> = { taken: 'В идеях', auto_idea: 'В идеях', skipped: 'Мимо', own: 'Наш ролик', low_fit: 'Не подходит' }
const OWN = 'Наш аккаунт'
const PERIODS: [string, string][] = [['7', '7 дней'], ['30', '30 дней'], ['all', 'Всё время']]
const REACH: [string, string][] = [['0', 'Любой охват'], ['1000', 'от 1 тыс.'], ['10000', 'от 10 тыс.'], ['100000', 'от 100 тыс.']]
// Подборки в фильтре — только те, что есть в ленте (Никита 08.12: «рефы Никиты — я ничего не присылаю»); наш аккаунт — в «Мониторе»
const GROUP_ORDER = ['Рефы Ивана', 'Конкуренты']
// Лента — только то, что подходит нам от 8/10 (Никита 08.12: «ниже 8 не вижу смысла», «зачем нужен этот фильтр?»)
const inLenta = (c: CardT) => inFeed(c) && (c.analysis.fit ?? 0) >= FIT_MIN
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
  if (c.in_plan) return <Link to="/ideas" state={{ focus: c.in_plan }} onClick={e => e.stopPropagation()}><StageChip col="idea" className="h-8 px-3 text-sm">{c.by === 'Разведка' ? 'Разведка взяла в идеи' : c.by ? `${c.by} взял в идеи` : 'В идеях'} →</StageChip></Link>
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

// Формат карточки чипами: как снято · приём
function Formats({ c, className }: { c: CardT; className?: string }) {
  if (!c.fmt && !c.move) return null
  const chip = 'inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-xs'
  return (
    <div className={cn('flex flex-wrap gap-1.5', className)}>
      {c.fmt && <span className={cn(chip, 'text-foreground')}>{c.fmt}</span>}
      {c.move && <span className={cn(chip, 'text-muted-foreground')}>{c.move}</span>}
    </div>
  )
}

// «×N» у карточки посчитан по одной метрике — той, что выросла сильнее (bot/scout.py: лайки или просмотры к медиане автора).
// Рядом показываем её же, иначе «×30,7» по лайкам стояло рядом с просмотрами (Никита 08.12: «где-то лайки, где-то просмотры — почему?»)
const byLikes = (c: CardT) => c.metric === 'лайки' || (!c.views && !!c.likes)
const Reach = ({ c }: { c: CardT }) => (byLikes(c)
  ? c.likes ? <><Heart className="size-3.5" />{num(c.likes)}</> : null
  : c.views ? <><Eye className="size-3.5" />{num(c.views)}</> : null)
const xTitle = (c: CardT) => `${byLikes(c) ? 'Лайков' : 'Просмотров'} в ${fmtX(c.x).replace('×', '')} раза больше, чем обычно у автора`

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
            <Cover c={c} className="size-full transition-transform duration-300 group-hover:scale-[1.03]" />
            {c.video ? <span className="absolute top-1/2 left-1/2 grid size-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white"><Play className="size-6 fill-current" /></span>
              : (c.slides?.length ?? 0) > 1 && <span className="absolute top-1/2 left-1/2 inline-flex h-10 -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-black/55 px-3.5 text-sm font-semibold text-white tabular-nums"><GalleryHorizontalEnd className="size-4" />{c.slides!.length}</span>}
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
        <span className={cn(pill, 'right-3 bg-primary text-primary-foreground')} title={xTitle(c)}>{fmtX(c.x)}</span>
      </button>
      <div className="flex flex-1 flex-col gap-4 p-4">
        <Fit fit={c.analysis.fit} />
        <Formats c={c} />
        <div className="mt-auto"><Decide c={c} /></div>
      </div>
    </article>
  )
}

// Ролик смотрим прямо здесь, без перехода в Instagram (Никита 08.12). Пробуем со звуком —
// браузер разрешает после клика по карточке; не разрешил — без звука, звук включается в плеере
function Player({ src, poster }: { src: string; poster?: string | null }) {
  const ref = useRef<HTMLVideoElement>(null)
  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = false
    v.play().catch(() => { v.muted = true; v.play().catch(() => {}) })
  }, [src])
  return <video ref={ref} className="aspect-[9/16] w-full object-contain" src={src} poster={poster || undefined} controls playsInline loop />
}

// Карусель — листать слайды стрелками на картинке или клавишами ← →
function Slides({ files }: { files: string[] }) {
  const [k, setK] = useState(0)
  const n = files.length
  const go = (d: number) => setK(i => (i + d + n) % n)
  useEffect(() => {
    const on = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1) }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  })
  const arrow = 'absolute top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full bg-black/55 text-white transition-colors hover:bg-black/75'
  return (
    <div className="relative aspect-[4/5] w-full">
      <img src={files[k]} alt={`Слайд ${k + 1} из ${n}`} className="size-full object-contain" />
      {n > 1 && <>
        <button onClick={() => go(-1)} className={cn(arrow, 'left-2')} aria-label="Предыдущий слайд"><ChevronLeft className="size-5" /></button>
        <button onClick={() => go(1)} className={cn(arrow, 'right-2')} aria-label="Следующий слайд"><ChevronRight className="size-5" /></button>
        <span className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white tabular-nums">{k + 1} из {n}</span>
      </>}
    </div>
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
            {c.video ? <Player src={c.video} poster={c.thumb} />
              : (c.slides?.length ?? 0) > 0 ? <Slides files={c.slides!} />
              : c.thumb ? <Cover c={c} className="aspect-[9/16] w-full" />
              : <div className="flex aspect-[9/16] flex-col justify-end bg-muted p-4 text-lg leading-snug font-semibold">{h ? quote(h) : a.idea_title}</div>}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[[fmtX(c.x), byLikes(c) ? 'лайков к обычному' : 'просмотров к обычному'], [num(c.views), 'просмотров'], [num(c.likes), 'лайков'], [`${a.fit ?? '—'}/10`, 'подходит нам']].map(([v, l]) => (
              <div key={l} className="rounded-lg border bg-card px-3 py-2">
                <div className="text-lg font-semibold tabular-nums">{v}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </div>
          <Button asChild variant="outline"><a href={c.url} target="_blank" rel="noreferrer"><ExternalLink />Оригинал</a></Button>
        </div>
        <div className="flex max-h-[calc(100svh-3rem)] min-h-0 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-4 scroll-quiet overflow-y-auto p-6 pr-12">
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
            {(c.fmt || c.move) && <Block icon={Shapes} label="Формат"><Formats c={c} /></Block>}
            {a.why && <Block icon={Flame} label="Почему залетело" tone="text-warning">{a.why}</Block>}
            {(a.angle || a.idea_title) && (
              <Block icon={Lightbulb} label="Как у нас" tone="text-st-idea">
                {a.idea_title && <p className="mb-1 text-lg font-semibold">{a.idea_title}</p>}
                {a.angle && <p>{a.angle}</p>}
              </Block>
            )}
            {(a.technique || a.format || c.transcript) && (
              <Button variant="ghost" className="self-start text-muted-foreground" onClick={() => setMore(!more)}>
                <Sparkles />{more ? 'Скрыть' : `Ещё: ${[a.technique && 'приём', a.format && 'как сделано', c.transcript && 'расшифровка'].filter(Boolean).join(', ')}`}
              </Button>
            )}
            {more && a.technique && <Block label="Приём">{a.technique}</Block>}
            {more && a.format && <Block label="Как сделано">{a.format}</Block>}
            {more && c.transcript && <Block label="Расшифровка"><span className="text-sm text-muted-foreground">{c.transcript}</span></Block>}
          </div>
          <div className="border-t bg-card px-6 py-4"><Decide c={c} big /></div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

// За кем следит разведка: добавить аккаунт ссылкой и посмотреть список по подборкам
const IG_RE = /instagram\.com\/([A-Za-z0-9_.]{2,30})|t\.me\/(?:s\/)?([A-Za-z0-9_]{4,40})|^@?([A-Za-z0-9_.]{2,30})$/i
const IG_SKIP = ['p', 'reel', 'reels', 'stories', 'explore', 'accounts', 'share', 'tv']
function parseAcc(t: string): Pick<Watch, 'plat' | 'acc'> | null {
  const m = t.trim().match(IG_RE)
  if (!m) return null
  if (m[2]) return ['s', 'joinchat', 'share', 'addstickers'].includes(m[2].toLowerCase()) ? null : { plat: 'telegram', acc: m[2] }
  const acc = (m[1] || m[3]).toLowerCase().replace(/\.$/, '')
  return IG_SKIP.includes(acc) ? null : { plat: 'instagram', acc }
}
const accName = (w: Pick<Watch, 'plat' | 'acc'>) => (w.plat === 'telegram' ? `t.me/${w.acc}` : `@${w.acc}`)
const accUrl = (w: Pick<Watch, 'plat' | 'acc'>) => (w.plat === 'telegram' ? `https://t.me/s/${w.acc}` : `https://www.instagram.com/${w.acc}/`)

// Подборки, в которые можно перенести аккаунт; «Наш аккаунт» — только подпись (на нём держится «Монитор»)
const WATCH_GROUPS: [string, string][] = [['ivan', 'Рефы Ивана'], ['competitor', 'Конкуренты']]
const groupKey = (g: string) => WATCH_GROUPS.find(x => x[1] === g)?.[0] || 'ivan'
// Добавить можно реф (Ивана) или конкурента: Никита рефы не присылает (08.12)
const ADD_KINDS: [string, string][] = [['ivan', 'Реф'], ['competitor', 'Конкурент']]

// Строка аккаунта: подпись правится на месте и сохраняется сама (уход из поля или Enter, Esc — вернуть),
// подборка — выпадающим списком, корзина — убрать из разведки (10 с на отмену)
function WatchRow({ w, onNote, onGroup, onRemove }: { w: Watch; onNote: (t: string) => void; onGroup: (k: string) => void; onRemove: () => void }) {
  const [v, setV] = useState<string | null>(null)
  const closed = useRef(false)
  const own = w.group === OWN
  const close = (keep: boolean) => {
    if (closed.current) return
    closed.current = true
    const t = (v ?? '').replace(/\s+/g, ' ').trim()
    if (keep && t !== w.desc) onNote(t)
    setV(null)
  }
  return (
    <li className="flex items-center gap-2 py-1.5 pr-1.5 pl-3">
      <a className="shrink-0 font-medium hover:underline" href={accUrl(w)} target="_blank" rel="noreferrer">{accName(w)}</a>
      {v != null ? (
        <Input data-watch-edit autoFocus value={v} maxLength={200} aria-label={`Подпись ${accName(w)}`} className="h-8 min-w-0 flex-1 text-sm"
          onChange={e => setV(e.target.value)} onBlur={() => close(true)}
          onFocus={e => { closed.current = false; const n = e.target.value.length; e.target.setSelectionRange(n, n) }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); close(true) } if (e.key === 'Escape') { e.preventDefault(); close(false) } }} />
      ) : (
        <button className="h-8 min-w-0 flex-1 truncate rounded-md px-2 text-left text-sm text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground focus-visible:bg-muted/60 focus-visible:outline-none"
          title={w.desc ? `${w.desc} — нажми, чтобы поправить` : 'Нажми, чтобы подписать'} onClick={() => setV(w.desc)}>
          {w.desc || 'подписать…'}
        </button>
      )}
      {!own && (
        <>
          <Select value={groupKey(w.group)} onValueChange={onGroup}>
            <SelectTrigger size="sm" aria-label={`Подборка ${accName(w)}`} className="w-[142px] shrink-0 border-transparent bg-transparent text-muted-foreground shadow-none hover:border-input hover:text-foreground dark:bg-transparent">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper" align="start">{WATCH_GROUPS.map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
          <Button variant="ghost" size="icon-sm" className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15" aria-label={`Убрать ${accName(w)} из разведки`} title="Убрать из разведки" onClick={onRemove}><Trash2 /></Button>
        </>
      )}
    </li>
  )
}

function WatchDialog() {
  const { act, toast } = useStore()
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState('')
  const [kind, setKind] = useState<string>('ivan')
  // Правки, пока сервер их не принял (10 с на отмену у переноса и удаления); после перезагрузки данных — сбрасываются
  const [ov, setOv] = useState<Record<string, { desc?: string; group?: string; gone?: boolean }>>({})
  useEffect(() => setOv({}), [SNAP.scout.watch])
  const k = (w: Pick<Watch, 'plat' | 'acc'>) => `${w.plat}:${w.acc}`
  const patch = (w: Watch, p: { desc?: string; group?: string; gone?: boolean } | null) =>
    setOv(o => { const n = { ...o }; if (p) n[k(w)] = { ...n[k(w)], ...p }; else delete n[k(w)]; return n })
  const list = (SNAP.scout.watch || []).filter(w => !ov[k(w)]?.gone).map(w => ({ ...w, ...ov[k(w)] }))
  const w = parseAcc(link)
  const ok = !!w
  const add = () => {
    if (!LIVE) return toast('Разведка пополняется только в живой версии', 'err')
    if (!w) return
    if (list.some(x => x.plat === w.plat && x.acc.toLowerCase() === w.acc.toLowerCase())) return toast(`${accName(w)} уже в разведке`, 'err')
    if (act(() => {}, undefined, undefined, { a: 'watch', text: link.trim(), group: kind })) setLink('')
  }
  const note = (x: Watch, t: string) => act(() => patch(x, { desc: t }), undefined, undefined, { a: 'watch_note', plat: x.plat, acc: x.acc, text: t })
  const move = (x: Watch, g: string) => {
    const label = WATCH_GROUPS.find(y => y[0] === g)![1]
    const was = ov[k(x)]
    act(() => patch(x, { group: label }), `${accName(x)} → «${label}»`, () => setOv(o => ({ ...o, [k(x)]: was || {} })),
      { a: 'watch_group', plat: x.plat, acc: x.acc, group: g })
  }
  const remove = (x: Watch) => act(() => patch(x, { gone: true }), `${accName(x)} больше не в разведке`, () => patch(x, { gone: false }),
    { a: 'unwatch', plat: x.plat, acc: x.acc })
  const groups = [...WATCH_GROUPS.map(g => g[1]), OWN].map(g => ({ g, items: list.filter(x => x.group === g) })).filter(x => x.items.length)
  return (
    <>
      <Button size="lg" variant="outline" className="bg-card" onClick={() => setOpen(true)}><Radar />За кем следим{list.length ? ` · ${list.length}` : ''}</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100svh-3rem)] grid-cols-[minmax(0,1fr)] scroll-quiet overflow-y-auto sm:max-w-2xl"
          onEscapeKeyDown={e => { if ((e.target as HTMLElement | null)?.closest?.('[data-watch-edit]')) e.preventDefault() }}>
          <DialogTitle className="text-xl font-semibold">За кем следим</DialogTitle>
          <DialogDescription className="sr-only">Аккаунты, которые смотрит разведка</DialogDescription>
          <div className="mt-2 flex flex-col gap-3 rounded-xl border bg-muted/40 p-4">
            <div className="text-sm font-semibold">Добавить аккаунт</div>
            <Input className="h-10 bg-card text-[15px]" placeholder="Ссылка на Instagram, Telegram-канал или @ник" value={link}
              onChange={e => setLink(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && ok) add() }} aria-invalid={!!link.trim() && !ok} />
            <div className="flex flex-wrap items-center gap-3">
              <ToggleGroup type="single" variant="outline" aria-label="Куда добавить" value={kind} onValueChange={v => v && setKind(v)}>
                {ADD_KINDS.map(([g, l]) => (
                  <ToggleGroupItem key={g} value={g} className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">{l}</ToggleGroupItem>
                ))}
              </ToggleGroup>
              <Button size="lg" className="ml-auto" disabled={!ok} onClick={add}><Plus />Добавить</Button>
            </div>
            {!!link.trim() && !ok && <p className="text-sm text-muted-foreground">Не похоже на ссылку на аккаунт. Пример: instagram.com/sermb2c или t.me/channel</p>}
          </div>
          {groups.length === 0 && <p className="text-muted-foreground">Пока ни за кем не следим</p>}
          {groups.map(({ g, items }) => (
            <section key={g}>
              <div className="mb-1.5 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{g} · {items.length}</div>
              <ul className="divide-y rounded-lg border bg-card">
                {items.map(x => <WatchRow key={k(x)} w={x} onNote={t => note(x, t)} onGroup={g2 => move(x, g2)} onRemove={() => remove(x)} />)}
              </ul>
            </section>
          ))}
        </DialogContent>
      </Dialog>
    </>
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
  for (const c of week) if (c.fmt) byFmt.set(c.fmt, [...(byFmt.get(c.fmt) || []), c.x])
  const best = [...byFmt].map(([f, xs]) => ({ f, m: median(xs), n: xs.length })).sort((a, b) => b.m - a.m)[0]
  const top = [...week].filter(c => c.views).sort((a, b) => (b.views || 0) - (a.views || 0))[0]
  return (
    <KpiRow>
      <Kpi icon={Zap} tone="blue" label="Вирусных сегодня" value={today} />
      <Kpi icon={Play} tone="cyan" label="Новых роликов сегодня" value={`+${SNAP.scout.new_last_day}`} />
      <Kpi icon={TrendingUp} tone="amber" label="Лучший формат · 7 дней" small value={best ? best.f : '—'}
        sub={best ? `${fmtX(Math.round(best.m * 10) / 10)} к обычному · ${best.n} ${plural(best.n, ['ролик', 'ролика', 'роликов'])}` : undefined}
        onClick={best ? () => setFmt(`s:${best.f}`) : undefined} />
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

// Формат — один выпадающий список с двумя группами: «Как снято» и «Приём». Значение: s:<как снято> | m:<приём>
function FmtFilter({ value, set, cards }: { value: string; set: (v: string) => void; cards: CardT[] }) {
  const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort((a, b) => a.localeCompare(b))
  const shots = uniq(cards.map(c => c.fmt)), moves = uniq(cards.map(c => c.move))
  return (
    <Select value={value} onValueChange={set}>
      <SelectTrigger aria-label="Формат" className="h-10 min-w-44 bg-card text-[15px]"><SelectValue /></SelectTrigger>
      <SelectContent position="popper" align="start">
        <SelectItem value={ALL}>Все форматы</SelectItem>
        {shots.length > 0 && <SelectGroup><SelectLabel>Как снято</SelectLabel>{shots.map(f => <SelectItem key={f} value={`s:${f}`}>{f}</SelectItem>)}</SelectGroup>}
        {moves.length > 0 && <SelectGroup><SelectLabel>Приём</SelectLabel>{moves.map(f => <SelectItem key={f} value={`m:${f}`}>{f}</SelectItem>)}</SelectGroup>}
      </SelectContent>
    </Select>
  )
}
const fmtPass = (c: CardT, v: string) => v === ALL || (v.startsWith('s:') ? c.fmt === v.slice(2) : c.move === v.slice(2))

export default function Feed() {
  const { s } = useStore()
  const [period, setPeriod] = useState('30')
  const [fmt, setFmt] = useState(ALL)
  const [grp, setGrp] = useState(ALL)
  const [reach, setReach] = useState('0')
  const [show, setShow] = useState<'new' | 'all'>('new')
  const feed = s.cards.filter(inLenta)
  const fresh = feed.filter(isNew)
  const todo = show === 'new' ? fresh : feed
  const groups = GROUP_ORDER.filter(g => todo.some(c => c.group === g))
  const pass = (c: CardT) => (period === 'all' || (!!c.date && c.date >= dayMinus(+period)))
    && fmtPass(c, fmt) && (grp === ALL || c.group === grp) && (c.views || 0) >= +reach
  const filtered = fmt !== ALL || grp !== ALL || reach !== '0' || period !== '30'
  const reset = () => { setPeriod('30'); setFmt(ALL); setGrp(ALL); setReach('0') }
  // Сначала ждущие решения, внутри — по силе выброса; фильтры — когда карточек столько, что есть что отсеивать
  const cards = todo.filter(pass).sort((a, b) => Number(isNew(b)) - Number(isNew(a)) || b.x - a.x)
  const showFilters = todo.length > 4 || filtered

  return (
    <Page>
      <PageHeader title="Лента вирусных" actions={
        <div className="flex items-center gap-2">
          {feed.length > fresh.length && (
            <ToggleGroup type="single" variant="outline" aria-label="Что показать" value={show} onValueChange={v => v && setShow(v as 'new' | 'all')}>
              <ToggleGroupItem value="new" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Новые · {fresh.length}</ToggleGroupItem>
              <ToggleGroupItem value="all" className="h-9 px-4 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">Все · {feed.length}</ToggleGroupItem>
            </ToggleGroup>
          )}
          <WatchDialog />
        </div>
      } />
      {feed.length > 0 && <Kpis cards={feed} setFmt={setFmt} />}
      {showFilters && (
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Filter label="Период" value={period} set={setPeriod} opts={PERIODS} />
          <FmtFilter value={fmt} set={setFmt} cards={todo} />
          {groups.length > 1 && <Filter label="Подборка" value={grp} set={setGrp} opts={[[ALL, 'Все подборки'], ...groups.map(g => [g, g] as [string, string])]} />}
          <Filter label="Охват" value={reach} set={setReach} opts={REACH} />
          {filtered && <Button variant="ghost" onClick={reset}>Сбросить</Button>}
        </div>
      )}
      {todo.length === 0 && (
        <div className="rounded-xl border bg-card p-8 text-center">
          <div className="text-lg font-semibold">{feed.length ? 'Новых нет — всё разобрано' : 'Лента пустая'}</div>
          <p className="mt-1 text-muted-foreground">Новые ролики появятся завтра утром</p>
          {feed.length > 0 && <Button size="lg" variant="outline" className="mt-4" onClick={() => setShow('all')}>Показать все · {feed.length}</Button>}
        </div>
      )}
      {todo.length > 0 && cards.length === 0 && (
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
