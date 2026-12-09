// Публикация: слева — содержимое отдельными блоками (хук, текст, призыв, для сборки, подпись, референс, черновик, обложка),
// справа — одна панель «что сделать сейчас» с главной кнопкой и путём ролика по этапам (как Assembly, Cofounder, TikTok Studio в Mobbin;
// блоки — как «Анализ от ИИ» у «Вирро»). Никита 07.12: «отдельный блок для хука, отдельный для текста… нет единой линии, что делать».
// Всё, что уходит Ивану, отменяется 10 с. Решить может любой из троих
import { useEffect, useRef, useState, type RefObject } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, CalendarDays, Check, ChevronLeft, ChevronRight, Clapperboard, Copy, Download, ExternalLink, Eye, FileText, GalleryHorizontal, Heart,
  Image as ImageIcon, Megaphone, MessageCircle, Mic, MousePointerClick,
  FolderOpen, Highlighter, Pause, PencilLine, Play, Plus, RotateCw, Send, Star, Trash2, TriangleAlert, Wrench, X,
} from 'lucide-react'
import { useItem, useStore } from '../store'
import { download, LIVE } from '@/lib/api'
import { cardByKey, dayMinus, daysSince, daysWord, ddmm, fmtX, hhmm, isMine, num, plural, SNAP, USERS, whoOf, type Item, type Look, type Thought } from '../data'
import { Block, Page, StageChip, StageIcon } from '@/components/app/page'
import { BuildSteps, buildStatus } from '@/components/app/build'
import { Cover } from '@/components/app/cover'
import { canRecord, VoiceRecorder } from '@/components/app/voice'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { COL_OF, COLS, STATUS, TONE, quote } from '@/lib/stage'

const VN = ['А', 'Б', 'В']
const NOTE_KEYS = ['Опора', 'Почему Ивану верить', 'Мысль, с которой выйдут', 'Узнавание', 'Поворот', 'План', 'Кому перешлют', 'Скрин-момент']
const PRE = ['idea', 'thoughts', 'writing', 'script_nikita', 'script_ivan', 'rejected']
const AFTER_REVIEW = ['cover', 'check', 'ready', 'published']
const fmtT = (t: number) => (t < 0 ? 'весь ролик' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`)
const hookVersion = (it: Item, line: string) => (it.hooks || []).findIndex(h => line.includes(h.replace(/\.$/, '')))

// Сценарий из бота → части: хуки, текст, призыв, заметки для сборки
function parseScript(text: string) {
  const hooks: { kind: string; text: string; line: string }[] = []
  const body: string[] = []
  const meta: Record<string, string> = {}
  const bodyAt: number[] = []   // номера непустых строк текста — чтобы править его целиком (Иван 09.12)
  for (const [n, l] of text.split('\n').entries()) {
    const h = l.match(/^Хук \d+\s*(?:\(([^)]*)\))?:\s*(.*)$/)
    if (h) { hooks.push({ kind: h[1] || '', text: h[2], line: l }); continue }
    const m = l.match(/^(Призыв|Кодовое слово|Кому перешлют|Скрин-момент|Опора|Мысль, с которой выйдут|Почему Ивану верить|Узнавание|Поворот|План):\s*(.*)$/)
    if (m) { const v = m[2].replace(/\s*—\s*для нас, не озвучивается$/, ''); meta[m[1]] = meta[m[1]] ? `${meta[m[1]]} · ${v}` : v; continue }
    body.push(l)
    if (l.trim()) bodyAt.push(n)
  }
  return { hooks, body: body.join('\n').trim(), meta, bodyAt }
}

function Caption({ text }: { text: string }) {
  const [all, setAll] = useState(false)
  const { toast } = useStore()
  return (
    <Block icon={FileText} label="Подпись к посту" action={<div className="flex gap-1">
      <Button variant="ghost" size="sm" onClick={() => { navigator.clipboard?.writeText(text); toast('Подпись скопирована') }}><Copy />Скопировать</Button>
      <Button variant="ghost" size="sm" onClick={() => setAll(!all)}>{all ? 'Свернуть' : 'Показать всю'}</Button>
    </div>}>
      <div className={cn('max-w-[62ch] whitespace-pre-wrap', !all && 'line-clamp-4')}>{text}</div>
    </Block>
  )
}

// «[проверить: …]» — метка завода для Ивана: подсвечиваем, а не показываем сырыми скобками.
// Иван 09.12: «расставлять акценты — где пауза, какую фразу выделить»: «[пауза]» и «**фраза**» в тексте сценария,
// сборщик ролика делает из них паузу в озвучке и выделение в голосе и субтитрах (bot.py auto_build_prompt)
const MARK_RE = /(\[проверить:[^\]]*\]|\[пауза\]|\*\*[^*\n]+\*\*)/
function Marked({ text }: { text: string }) {
  return <>{text.split(MARK_RE).map((p, i) => p.startsWith('[проверить:')
    ? <span key={i} className="mx-0.5 rounded bg-warning/15 px-1.5 py-0.5 text-[13px] font-medium whitespace-nowrap text-warning">{p.slice(1, -1)}</span>
    : p === '[пауза]'
      ? <span key={i} className="mx-1 inline-flex -translate-y-px items-center gap-1 rounded-full bg-muted px-2 py-0.5 align-middle text-xs font-medium whitespace-nowrap text-muted-foreground"><Pause className="size-3" />пауза</span>
      : /^\*\*[^*]+\*\*$/.test(p)
        ? <strong key={i} className="rounded bg-primary/15 px-1 font-semibold text-foreground">{p.slice(2, -2)}</strong>
        : p)}</>
}

// Кнопки над полем правки: пауза в место курсора, акцент на выделенную фразу (повторно — снять). Фокус из поля не уходит
function MarkTools({ ta, setV }: { ta: RefObject<HTMLTextAreaElement | null>; setV: (v: string) => void }) {
  const { toast } = useStore()
  const apply = (fn: (v: string, a: number, b: number) => [string, number, number] | null) => {
    const el = ta.current
    if (!el) return
    const r = fn(el.value, el.selectionStart, el.selectionEnd)
    if (!r) return
    setV(r[0])
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(r[1], r[2]) })
  }
  const pause = () => apply((v, _a, b) => {
    const pre = v.slice(0, b), post = v.slice(b)
    const ins = (pre && !/\s$/.test(pre) ? ' ' : '') + '[пауза]' + (post && !/^\s/.test(post) ? ' ' : '')
    return [pre + ins + post, b + ins.length, b + ins.length]
  })
  const accent = () => apply((v, a, b) => {
    const sel = v.slice(a, b)
    if (!sel.trim()) { toast('Выдели фразу — потом «Акцент»'); return null }
    const lead = sel.match(/^\s*/)![0], trail = sel.match(/\s*$/)![0], core = sel.trim()
    const next = /^\*\*[\s\S]+\*\*$/.test(core) ? core.slice(2, -2) : `**${core.replace(/\*\*/g, '')}**`
    return [v.slice(0, a) + lead + next + trail + v.slice(b), a + lead.length, a + lead.length + next.length]
  })
  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" size="sm" title="Пауза там, где стоит курсор" onMouseDown={e => e.preventDefault()} onClick={pause}><Pause />Пауза</Button>
      <Button type="button" variant="outline" size="sm" title="Выделить фразу голосом и в субтитрах" onMouseDown={e => e.preventDefault()} onClick={accent}><Highlighter />Акцент</Button>
    </div>
  )
}

// Иван 09.12: «редактировать сценарий только построчно неудобно — сделать, чтобы целиком». Нажал на текст — весь текст в одном поле;
// сохраняется само, когда ушёл из поля (или Ctrl+Enter); Esc — вернуть как было
function EditBody({ value, editable, onSave }: { value: string; editable: boolean; onSave: (v: string) => void }) {
  const [v, setV] = useState<string | null>(null)
  const closed = useRef(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  useEffect(() => { const el = ta.current; if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px` } }, [v])
  const lines = value.split('\n').filter(l => l.trim())
  const view = <div className="flex flex-col gap-1">{lines.map((l, i) => <p key={l + i} className="py-0.5"><Marked text={l} /></p>)}</div>
  if (!editable) return view
  if (v != null) {
    const close = (keep: boolean) => {
      if (closed.current) return
      closed.current = true
      const t = v.split('\n').map(l => l.trim()).filter(Boolean).join('\n')
      if (keep && t && t !== lines.join('\n')) onSave(t)
      setV(null)
    }
    return (
      <div className="-mx-2 flex flex-col gap-2">
        <MarkTools ta={ta} setV={setV} />
        <Textarea ref={ta} autoFocus value={v} title="Сохранится само · Esc — вернуть как было" onChange={e => setV(e.target.value)}
          onFocus={e => { closed.current = false; const n = e.target.value.length; e.target.setSelectionRange(n, n) }}
          onBlur={() => close(true)}
          onKeyDown={e => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); close(true) }
            if (e.key === 'Escape') { e.preventDefault(); close(false) }
          }}
          className="min-h-40 resize-none px-2 py-1.5 text-[length:inherit] leading-relaxed md:text-[length:inherit]" />
      </div>
    )
  }
  return (
    <div role="button" tabIndex={0} title="Нажми, чтобы поправить весь текст" onClick={() => setV(lines.join('\n'))} onKeyDown={e => { if (e.key === 'Enter') setV(lines.join('\n')) }}
      className="group relative -mx-2 cursor-text rounded-md px-2 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none">
      {view}
      <PencilLine className="absolute top-2 right-2 size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
    </div>
  )
}

// Иван 07.12: «прикольно было бы тут руками что-то править — мне может не нравиться одно слово». Нажал на строку — правишь на месте.
// Сохраняется само, как только ушёл из строки или нажал Enter (Никита 08.12: «без бесконечных Сохранить»); Esc — вернуть как было.
// Сохранение — через act: 10 с на отмену, как всё, что уходит дальше; ИИ строку не переписывает
function EditLine({ value, editable, onSave, className }: { value: string; editable: boolean; onSave: (v: string) => void; className?: string }) {
  const [v, setV] = useState<string | null>(null)
  const closed = useRef(false)
  const ta = useRef<HTMLTextAreaElement>(null)
  if (!editable) return <p className={className}><Marked text={value} /></p>
  if (v != null) {
    const close = (keep: boolean) => {
      if (closed.current) return
      closed.current = true
      const t = v.replace(/\s*\n\s*/g, ' ').trim()
      if (keep && t && t !== value) onSave(t)
      setV(null)
    }
    return (
      <div className={cn('-mx-2 flex flex-col gap-2', className)}>
        <MarkTools ta={ta} setV={setV} />
        <Textarea ref={ta} autoFocus value={v} title="Сохранится само · Esc — вернуть как было" onChange={e => setV(e.target.value)}
          onFocus={e => { closed.current = false; const n = e.target.value.length; e.target.setSelectionRange(n, n) }}
          onBlur={() => close(true)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); close(true) }
            if (e.key === 'Escape') { e.preventDefault(); close(false) }
          }}
          className="min-h-0 resize-none px-2 py-0.5 text-[length:inherit] [line-height:inherit] [font-weight:inherit] md:text-[length:inherit]" />
      </div>
    )
  }
  return (
    <p role="button" tabIndex={0} title="Нажми, чтобы поправить" onClick={() => setV(value)} onKeyDown={e => { if (e.key === 'Enter') setV(value) }}
      className={cn('group -mx-2 cursor-text rounded-md px-2 transition-colors hover:bg-muted/60 focus-visible:bg-muted/60 focus-visible:outline-none', className)}>
      <Marked text={value} />
      <PencilLine className="ml-1.5 inline size-3.5 -translate-y-px text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
    </p>
  )
}

function ScriptBlocks({ it }: { it: Item }) {
  const { s, act, dispatch, toast } = useStore()   // до раннего выхода: хуки — всегда в одном порядке
  const text = it.script?.text
  if (!text) {
    const wait = it.stage === 'writing' ? 'Завод пишет сценарий.' : ''   // мысли — своим блоком и в правой панели
    if (!wait && !it.text) return null
    // текст темы от разведки и «Подкинь идеи» — подписанными частями; ссылка на оригинал и «Основа» уже есть в «Референсе» и в шапке
    const parts = (it.text || '').split('\n').map(l => l.match(/^(Как у нас|Хук там|Хук|Опора|Почему зашло|Почему зайдёт|Из разведки|Основа):\s*(.*)$/))
    if (it.text && parts.some(Boolean)) {
      const name: Record<string, string> = { 'Хук там': 'Хук у оригинала', 'Почему зашло': 'Почему там зашло', 'Опора': 'История Ивана' }
      return (
        <Block icon={FileText} label="Тема">
          <div className="flex max-w-[62ch] flex-col gap-4">
            {wait && <p className="text-muted-foreground">{wait}</p>}
            {parts.map((m, k) => m && m[2] && m[1] !== 'Из разведки' && m[1] !== 'Основа' && (
              <div key={k}>
                <div className="mb-1 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{name[m[1]] || m[1]}</div>
                <p className="text-pretty">{m[2]}</p>
              </div>
            ))}
          </div>
        </Block>
      )
    }
    return (
      <Block icon={FileText} label={it.text ? 'Текст ролика' : 'Сценарий'}>
        {wait && <p className="text-muted-foreground">{wait}</p>}
        {it.text && <p className={cn('max-w-[62ch] whitespace-pre-wrap', wait && 'mt-3')}>{it.text}</p>}
      </Block>
    )
  }
  const { hooks, body, meta, bodyAt } = parseScript(text)
  // план сценариста (с 09.12, bot/prompts/script-v2.md) — для Никиты; Ивану, как раньше, только «Кому перешлют» и «Скрин-момент»
  const notes = (s.user === 'nikita' ? NOTE_KEYS : NOTE_KEYS.slice(-2)).filter(k => meta[k])
  const editable = it.stage === 'script_nikita' || it.stage === 'script_ivan'
  const sc = it.script!
  // заменить одну строку сценария; было → стало уходит в журнал правок (в боте — «✍️ Поправлю сам»)
  const saveText = (next: string) => {
    const prev = sc
    act(() => dispatch({ type: 'patch', id: it.id, patch: { script: { ...sc, text: next, hand: (sc.hand || 0) + 1 } } }),
      'Сохранено как есть — ИИ не переписывает',
      () => { dispatch({ type: 'patch', id: it.id, patch: { script: prev } }); toast('Правка отменена') },
      { a: 'sself', id: it.id, text: next })
  }
  const saveLine = (line: string, next: string) => {
    const lines = text.split('\n'); const k = lines.indexOf(line)
    if (k < 0) return
    lines[k] = next
    saveText(lines.join('\n'))
  }
  // весь текст сценария разом: строки между первой и последней строкой текста заменяем новыми (хуки, призыв и план не трогаем)
  const saveBody = (next: string) => {
    if (!bodyAt.length) return
    const lines = text.split('\n'), a = bodyAt[0], b = bodyAt[bodyAt.length - 1]
    // хук или метка, затесавшиеся между строками текста (старые сценарии), не теряем — ставим сразу после текста
    const kept = lines.slice(a, b + 1).filter((l, k) => l.trim() && !bodyAt.includes(a + k))
    saveText([...lines.slice(0, a), ...next.split('\n'), ...kept, ...lines.slice(b + 1)].join('\n'))
  }
  return (
    <>
      {hooks.length > 0 && (
        <Block icon={MousePointerClick} label={hooks.length > 1 ? `Хук · ${hooks.length} версии` : 'Хук'} tone="text-link">
          <div className="flex flex-col gap-3">
            {hooks.map((h, i) => {
              const v = hookVersion(it, h.line)
              return (
                <div key={i} className="flex gap-3">
                  <span className={cn('grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold', v >= 0 ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{VN[i] || i + 1}</span>
                  <div className="min-w-0">
                    <EditLine value={h.text} editable={editable} className="text-[17px] leading-snug font-medium" onSave={t => saveLine(h.line, h.line.slice(0, h.line.length - h.text.length) + t)} />
                    <p className="mt-0.5 text-xs text-muted-foreground">{[h.kind, v >= 0 ? `в черновике — версия ${VN[v]}` : ''].filter(Boolean).join(' · ')}</p>
                  </div>
                </div>
              )
            })}
          </div>
        </Block>
      )}
      <Block icon={FileText} label="Текст сценария">
        <div className="max-w-[62ch] text-pretty"><EditBody value={body} editable={editable} onSave={saveBody} /></div>
      </Block>
      {(meta['Призыв'] || meta['Кодовое слово']) && (
        <Block icon={Megaphone} label="Призыв" tone="text-success">
          <EditLine value={meta['Призыв'] || ''} editable={editable && !!meta['Призыв']} className="max-w-[62ch]" onSave={t => { const l = text.split('\n').find(x => x.startsWith('Призыв:')); if (l) saveLine(l, 'Призыв: ' + t) }} />
          {meta['Кодовое слово'] && <p className="mt-3 text-sm text-muted-foreground">Кодовое слово <b className="ml-1 rounded-md bg-success/15 px-2 py-0.5 font-semibold text-success">{meta['Кодовое слово']}</b></p>}
        </Block>
      )}
      {notes.length > 0 && (
        <Block icon={Wrench} label="Для сборки — не озвучивается">
          <div className="flex max-w-[62ch] flex-col gap-3 text-sm">
            {notes.map(k => <div key={k}><div className="mb-0.5 font-medium">{k}</div><p className="text-muted-foreground">{meta[k]}</p></div>)}
          </div>
        </Block>
      )}
    </>
  )
}

// Мысли к теме — голосом (расшифровка) или текстом, из бота и с сайта; из них завод пишет сценарий
function ThoughtsBlock({ it }: { it: Item }) {
  const list = it.thoughts || []
  if (!list.length) return null
  return (
    <Block icon={Mic} label={`Мысли к теме · ${list.length}`}>
      <ol className="flex flex-col gap-4">
        {list.map((t, n) => (
          <li key={n} className="flex flex-col gap-1">
            <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {t.voice ? <Mic className="size-3.5" aria-label="голосом" /> : <PencilLine className="size-3.5" aria-label="текстом" />}
              {t.who}{t.at && ` · ${ddmm(t.at.slice(0, 10))} ${t.at.slice(11, 16)}`}
            </span>
            <p className="max-w-[62ch] whitespace-pre-wrap">{t.text}</p>
          </li>
        ))}
      </ol>
    </Block>
  )
}

// Образ двойника перед сборкой: как в боте — фото, ⭐ у предложенного, одно нажатие (10 с на «Отменить»)
function LookPick({ it, looks }: { it: Item; looks: Look[] }) {
  const { act, dispatch, toast } = useStore()
  const pick = (l: Look) => {
    const prev = it.build
    act(() => dispatch({ type: 'patch', id: it.id, patch: { build: { step: 'queue', wait: 'factory', kind: 'build' } } }),
      `Снимаем в образе «${l.name}» — сборка начнётся через 10 с`,
      () => { dispatch({ type: 'patch', id: it.id, patch: { build: prev } }); toast('Отменено, образ не выбран') },
      { a: 'look', id: it.id, key: l.key })
  }
  return (
    <div className="grid grid-cols-3 gap-2">
      {looks.map(l => (
        <button key={l.key} onClick={() => pick(l)} aria-label={`Снимаем в образе «${l.name}»`}
          className={cn('group flex flex-col gap-1.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-ring')}>
          <span className={cn('relative block aspect-[9/16] overflow-hidden rounded-lg border bg-muted transition-[border-color,box-shadow] group-hover:border-primary group-hover:ring-2 group-hover:ring-primary/30',
            l.rec && 'border-primary')}>
            {l.img && <img src={l.img} alt="" loading="lazy" className="size-full object-cover" />}
            {l.rec && <span className="absolute top-1.5 left-1.5 grid size-6 place-items-center rounded-full bg-primary text-primary-foreground" title="Соседние ролики — в других образах">
              <Star className="size-3.5 fill-current" /></span>}
          </span>
          <span className="text-xs leading-snug text-pretty">{l.name}{l.rec && <span className="text-muted-foreground"> · предлагаю</span>}</span>
        </button>
      ))}
    </div>
  )
}

function RefBlock({ it }: { it: Item }) {
  const { s } = useStore()
  const c = cardByKey(s.cards, it.scout)
  if (!c) return null
  const a = c.analysis
  return (
    <Block icon={Clapperboard} label="Референс">
      <div className="flex gap-4">
        {c.thumb && <Cover c={c} className="aspect-[9/16] w-24 shrink-0 rounded-lg" />}
        <div className="min-w-0">
          <p className="font-semibold">@{c.account} <span className="font-normal text-muted-foreground">· {fmtX(c.x)} к обычному · {num(c.views)} просмотров</span></p>
          {a.hook && <p className="mt-2">{quote(a.hook)}</p>}
          {a.why && <p className="mt-2 text-sm text-muted-foreground">{a.why}</p>}
          <div className="mt-3 flex gap-2">
            <Button asChild variant="outline" size="sm"><Link to={`/feed/${encodeURIComponent(c.key)}`}>Весь разбор</Link></Button>
            <Button asChild variant="ghost" size="sm"><a href={c.url} target="_blank" rel="noreferrer"><ExternalLink />Оригинал</a></Button>
          </div>
        </div>
      </div>
    </Block>
  )
}

// Черновик: видео, версии А/Б/В по хукам, правки на секунде. Решение — в правой панели
function Player({ it, canMark }: { it: Item; canMark: boolean }) {
  const { s, dispatch } = useStore()
  const vid = useRef<HTMLVideoElement>(null)
  const [v, setV] = useState(0)
  const [cur, setCur] = useState(0)
  const [dur, setDur] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [pending, setPending] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const marks = s.marks[it.id] || []
  const seek = (t: number) => { if (vid.current && t >= 0) { vid.current.currentTime = t; setCur(t) } }
  const toggle = () => { const el = vid.current; if (!el) return; if (el.paused) el.play(); else el.pause() }
  const startMark = (t: number) => { vid.current?.pause(); setPending(t); setNote('') }
  const addMark = () => {
    if (pending == null || !note.trim()) return
    dispatch({ type: 'mark', id: it.id, mark: { t: pending, v, text: note.trim() } })
    setPending(null); setNote('')
  }
  return (
    <div className="flex flex-col gap-4">
      {it.files.length > 1 && (
        <Tabs value={String(v)} onValueChange={x => { setV(+x); setCur(0); setPlaying(false) }}>
          <TabsList>
            {it.files.map((_, i) => {
              const n = marks.filter(m => m.v === i).length
              return <TabsTrigger key={i} value={String(i)} className="px-4">Версия {VN[i]}{n > 0 && <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[11px] text-primary-foreground">{n}</span>}</TabsTrigger>
            })}
          </TabsList>
        </Tabs>
      )}
      <div className="grid grid-cols-[260px_1fr] gap-5">
        <div className="flex flex-col gap-2">
          <video key={it.files[v]} ref={vid} src={it.files[v]} poster={(v === 0 && it.poster) || undefined} preload="metadata" onClick={toggle}
            className="aspect-[9/16] w-full cursor-pointer rounded-lg bg-black object-cover"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
            onTimeUpdate={e => setCur(e.currentTarget.currentTime)} onSeeked={e => setCur(e.currentTarget.currentTime)}
            onLoadedMetadata={e => setDur(e.currentTarget.duration)} />
          <div className="flex items-center gap-2">
            <Button size="icon-sm" variant="secondary" aria-label={playing ? 'Пауза' : 'Смотреть'} onClick={toggle}>{playing ? <Pause /> : <Play />}</Button>
            <div className="relative h-2 flex-1 cursor-pointer rounded-full bg-muted" onClick={e => {
              const r = e.currentTarget.getBoundingClientRect()
              if (dur) seek(((e.clientX - r.left) / r.width) * dur)
            }}>
              <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${dur ? (cur / dur) * 100 : 0}%` }} />
              {marks.filter(m => m.v === v && m.t >= 0).map((m, i) => (
                <button key={i} aria-label={`Правка на ${fmtT(m.t)}`} className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-warning"
                  style={{ left: `${dur ? (m.t / dur) * 100 : 0}%` }} title={`${fmtT(m.t)} · ${m.text}`} onClick={e => { e.stopPropagation(); seek(m.t) }} />
              ))}
            </div>
            <span className="text-xs text-muted-foreground tabular-nums">{fmtT(cur)} / {fmtT(dur)}</span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          {canMark && pending == null && (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => startMark(vid.current?.currentTime ?? cur)}><Plus />Правка на {fmtT(cur)}</Button>
              <Button variant="ghost" onClick={() => startMark(-1)}><Plus />Ко всему ролику</Button>
            </div>
          )}
          {canMark && pending != null && (
            <div className="flex flex-col gap-2 rounded-lg border border-primary/50 p-3">
              <div className="text-sm font-medium">{fmtT(pending)} · версия {VN[v]}</div>
              <Textarea autoFocus rows={2} placeholder="Что поправить: «ударение в „каталоге“»" value={note}
                onChange={e => setNote(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addMark() } }} />
              <div className="flex gap-2"><Button disabled={!note.trim()} onClick={addMark}>Добавить</Button><Button variant="ghost" onClick={() => setPending(null)}>Отмена</Button></div>
            </div>
          )}
          {marks.map((m, i) => (
            <div key={i} className="flex items-start gap-3 rounded-lg border px-3 py-2.5">
              <button className="font-semibold text-link tabular-nums" onClick={() => { setV(m.v); setTimeout(() => seek(m.t), 50) }}>{fmtT(m.t)}</button>
              <span className="text-xs leading-6 text-muted-foreground">{VN[m.v]}</span>
              <span className="flex-1">{m.text}</span>
              {canMark && <Button variant="ghost" size="icon-xs" className="text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15" aria-label="Удалить правку" onClick={() => dispatch({ type: 'unmark', id: it.id, index: i })}><X /></Button>}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function DraftBlock({ it }: { it: Item }) {
  const [open, setOpen] = useState(false)
  if (it.stage === 'production') return (
    <Block icon={Clapperboard} label="Черновик" tone={it.failed ? 'text-destructive' : 'text-st-build'}>
      <p>{it.failed ? `Сборка не дошла: ${it.failed}` : `Завод собирает ролик${it.running ? ` — ${it.running}` : ''}.`}</p>
    </Block>
  )
  if (AFTER_REVIEW.includes(it.stage)) return (
    <Block icon={Clapperboard} label="Черновик · одобрен" action={<Button variant="ghost" size="sm" onClick={() => setOpen(!open)}>{open ? 'Свернуть' : 'Смотреть'}</Button>}>
      {open ? <Player it={it} canMark={false} /> : <p className="text-muted-foreground">Иван дал «Ок».</p>}
    </Block>
  )
  if (!it.files.length) return (
    <Block icon={Clapperboard} label="Черновик" tone="text-st-review">
      <p className="text-muted-foreground">Ролик ещё не загрузился. Он появится здесь, как только завод его пришлёт.</p>
    </Block>
  )
  return (
    <Block icon={Clapperboard} label={`Черновик · пришёл ${hhmm(it.since)}`} tone="text-st-review">
      <Player it={it} canMark={it.stage === 'review_nikita' || it.stage === 'review_ivan'} />
    </Block>
  )
}

function CoverBlock({ it }: { it: Item }) {
  return (
    // «Утверждена» без имени Иван прочитал как своё одобрение (08.12) — пишем, кто одобрил, и показываем все варианты, что ушли Ивану
    <Block icon={ImageIcon} label={it.stage === 'cover' || !it.coverBy ? 'Обложка' : `Обложка · ок ${it.coverBy === 'Иван' ? 'Ивана' : 'Никиты'}`} tone={it.stage === 'cover' ? 'text-st-review' : undefined}>
      <div className="flex flex-wrap items-start gap-5">
        {it.cover ? (
          <figure className="flex flex-col gap-2">
            <img className="aspect-[9/16] w-52 rounded-lg object-cover" src={it.cover} alt="" />
            {!!it.coverAlt?.length && <figcaption className="text-sm text-muted-foreground">Выбор {it.coverBy === 'Иван' ? 'Ивана' : 'Никиты'}</figcaption>}
          </figure>
        ) : <p className="text-muted-foreground">Обложка собирается.</p>}
        {it.coverAlt?.map((src, k) => (
          <figure key={src} className="flex flex-col gap-2">
            <img className="aspect-[9/16] w-52 rounded-lg object-cover" src={src} alt="" />
            <figcaption className="text-sm text-muted-foreground">Вариант {k + 2}</figcaption>
          </figure>
        ))}
        {it.coverFix && <p className="text-muted-foreground">Переделываем: «{it.coverFix}»</p>}
      </div>
    </Block>
  )
}

// Слайды карусели лентой; по клику — крупно, листать стрелками или клавишами ← →
function SlidesBlock({ it }: { it: Item }) {
  const [at, setAt] = useState<number | null>(null)
  const n = it.files.length
  const step = (k: number) => setAt(a => (a === null ? a : (a + k + n) % n))
  return (
    <Block icon={GalleryHorizontal} label={n ? `Слайды · ${n}` : 'Слайды'}>
      {n ? (
        <div className="scroll-thin -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
          {it.files.map((src, k) => (
            <button key={src} aria-label={`Слайд ${k + 1}`} onClick={() => setAt(k)}
              className="shrink-0 overflow-hidden rounded-lg border transition-colors hover:border-foreground/30 focus-visible:border-primary focus-visible:outline-none">
              <img className="aspect-[4/5] w-52 object-cover" src={src} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : <p className="text-muted-foreground">Слайды этой карусели не сохранились.</p>}
      <Dialog open={at !== null} onOpenChange={o => !o && setAt(null)}>
        <DialogContent className="w-auto max-w-[min(92vw,640px)] gap-3 p-4" onKeyDown={e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1) }}>
          <DialogTitle className="text-sm font-medium text-muted-foreground tabular-nums">Слайд {(at ?? 0) + 1} из {n}</DialogTitle>
          <DialogDescription className="sr-only">{it.title}</DialogDescription>
          {at !== null && <img className="max-h-[78vh] w-full rounded-md object-contain" src={it.files[at]} alt={`Слайд ${at + 1}`} />}
          {n > 1 && (
            <div className="flex justify-between">
              <Button variant="outline" onClick={() => step(-1)}><ChevronLeft />Назад</Button>
              <Button variant="outline" onClick={() => step(1)}>Дальше<ChevronRight /></Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Block>
  )
}

// Вышедшая публикация: ссылка на пост и цифры из разведки (те же, что в «Мониторе»)
function PostedBlock({ it }: { it: Item }) {
  const st = it.stats
  const figs = st ? ([[Heart, st.likes, ['лайк', 'лайка', 'лайков']], [MessageCircle, st.comments, ['комментарий', 'комментария', 'комментариев']],
    [Eye, st.views, ['просмотр', 'просмотра', 'просмотров']]] as const).filter(f => f[1] != null) : []
  return (
    <Block icon={Check} label="В Instagram" tone="text-st-done"
      action={<Button asChild variant="outline" size="sm"><a href={it.instagram!} target="_blank" rel="noreferrer"><ExternalLink />Открыть пост</a></Button>}>
      {figs.length ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          {figs.map(([I, v, w]) => <span key={w[2]} className="flex items-center gap-2"><I className="size-4 text-muted-foreground" /><b className="text-lg font-semibold tabular-nums">{num(v as number)}</b><span className="text-sm text-muted-foreground">{plural(v as number, [...w])}</span></span>)}
          {st?.at && <span className="text-sm text-muted-foreground">на {ddmm(st.at)}</span>}
        </div>
      ) : <p className="text-muted-foreground">Цифр пока нет.</p>}
    </Block>
  )
}

// Дата выхода: кнопка в шапке → календарь на три недели. Занятые дни подписаны, прошлые закрыты.
// В боте то же — «📅 ±1 день» под карточкой; здесь сразу на нужный день. Отменяется 10 с, как любое решение
const WD = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб']
const WD_ROW = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']
const MON = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря']
const dow = (d: string) => new Date(`${d}T12:00:00Z`).getUTCDay()
const dayLabel = (d: string) => `${WD[dow(d)]}, ${ddmm(d)}`

function DatePick({ it }: { it: Item }) {
  const { s, act, dispatch, toast } = useStore()
  const [open, setOpen] = useState(false)
  const movable = !['idea', 'published', 'rejected'].includes(it.stage)
  if (!it.date && !movable) return null
  if (!movable) return <span className="text-sm text-muted-foreground">{it.stage === 'published' ? 'вышло' : 'выход'} {dayLabel(it.date!)}</span>
  const today = SNAP.generated.slice(0, 10)
  const start = (dow(today) + 6) % 7          // сколько дней назад был понедельник
  const days = Array.from({ length: 21 }, (_, k) => dayMinus(start - k))
  const busy = new Map<string, Item[]>()
  for (const x of s.items) if (x.date && x.id !== it.id && COL_OF[x.stage] && x.stage !== 'idea') busy.set(x.date, [...(busy.get(x.date) || []), x])
  const pick = (d: string) => {
    const was = it.date
    setOpen(false)
    act(() => dispatch({ type: 'patch', id: it.id, patch: { date: d } }), `Выход — ${dayLabel(d)}`,
      () => { dispatch({ type: 'patch', id: it.id, patch: { date: was } }); toast('Отменено, дата прежняя') }, { a: 'date', id: it.id, date: d })
  }
  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setOpen(true)} title="Перенести дату выхода">
        <CalendarDays />{it.date ? `Выход ${dayLabel(it.date)}` : 'Поставить дату выхода'}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogTitle className="text-xl font-semibold">Когда выходит</DialogTitle>
          <DialogDescription className="sr-only">{it.date ? `Сейчас — ${dayLabel(it.date)}` : 'Пока без даты'}</DialogDescription>
          <div className="mt-2 grid grid-cols-7 gap-1.5">
            {WD_ROW.map(w => <div key={w} className="pb-1 text-center text-xs font-medium text-muted-foreground">{w}</div>)}
            {days.map((d, k) => {
              const past = d < today
              const cur = d === it.date
              const taken = busy.get(d) || []
              const first = k === 0 || d.endsWith('-01')
              return (
                <button key={d} type="button" disabled={past || cur} onClick={() => pick(d)}
                  className={cn('flex min-h-[84px] flex-col gap-1 rounded-lg border p-2 text-left transition-colors',
                    past ? 'border-transparent text-muted-foreground/40' : 'bg-card hover:border-primary hover:bg-primary/5 focus-visible:border-primary focus-visible:outline-none',
                    cur && 'border-primary bg-primary/10 text-foreground',
                    !past && !cur && taken.length > 0 && 'bg-muted/60')}>
                  <span className="flex items-baseline gap-1">
                    <span className="text-[15px] font-semibold tabular-nums">{+d.slice(8)}</span>
                    {first && <span className="text-xs text-muted-foreground">{MON[+d.slice(5, 7) - 1]}</span>}
                  </span>
                  {cur ? <span className="text-xs font-medium text-link">сейчас</span>
                    : d === today ? <span className="text-xs text-muted-foreground">сегодня</span> : null}
                  {!past && taken.map(x => <span key={x.id} className="line-clamp-2 text-[11px] leading-tight text-muted-foreground">{x.title}</span>)}
                </button>
              )
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

// Правая панель: что сделать сейчас — одна главная кнопка; ниже путь ролика по этапам
// Поле «Правка» / «Свой хук» / «Мысль текстом» / правка обложки
function FixBox({ value, setValue, placeholder, send, label, cancel }: { value: string; setValue: (v: string | null) => void; placeholder: string; send: (t: string) => void; label: string; cancel?: () => void }) {
  return (
    <div className="flex flex-col gap-2">
      <Textarea autoFocus rows={4} placeholder={placeholder} value={value} onChange={e => setValue(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" disabled={!value.trim()} onClick={() => send(value.trim())}><Send />{label}</Button>
        <Button size="lg" variant="ghost" onClick={() => { setValue(null); cancel?.() }}>Отмена</Button>
      </div>
    </div>
  )
}

function NextStep({ it }: { it: Item }) {
  const { s, move, act, dispatch, toast, reload, stamp } = useStore()
  const [fix, setFix] = useState<string | null>(null)
  const [pick, setPick] = useState(false)
  const [own, setOwn] = useState(false)   // свой хук вместо предложенных (в боте — «✍️ Свой хук»)
  const marks = s.marks[it.id] || []
  const hooks = it.script ? parseScript(it.script.text).hooks.map(h => h.text) : []
  // «Ок» Ивана: несколько хуков — сначала выбрать один или собрать тест всех (как в боте)
  const okScript = (hook?: number | 'all' | 'own', what?: string, text?: string) => move(it.id, 'production', `Сценарий одобрен${what ? `, ${what}` : ''} — сборка начнётся через 10 с`,
    { running: 'сборка в очереди' }, undefined, { a: 'sok', id: it.id, ...(hook !== undefined ? { hook } : {}), ...(text ? { text } : {}) })
  // обложки ещё нет или её переделывают — ход завода, а не человека
  const who = whoOf(it)
  const mine = isMine(who, s.user)
  const whoName = who === 'ivan' ? 'Ивана' : who === 'nikita' ? 'Никиту' : ''
  const d = daysSince(it.since)

  // поле правки — отдельный компонент снаружи NextStep: объявленный внутри, он пересоздавался на каждую букву (текст печатался задом наперёд, 09.12)
  const fixProps = { value: fix || '', setValue: (v: string | null) => setFix(v) }

  let what = ''
  let body: React.ReactNode = null
  const wide = 'w-full'
  switch (it.stage) {
    case 'idea':
      what = 'Решить, берём ли тему'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'writing', 'Взяли рилсом — завод напишет сценарий сам', {}, undefined, { a: 'take', id: it.id })}>Берём рилсом</Button>
        <Button size="lg" variant="outline" className={wide} onClick={() => move(it.id, 'rejected', 'Тема убрана в «Не берём»', {}, undefined, { a: 'reject', id: it.id })}>Не берём</Button></>
      break
    case 'thoughts': {
      const has = (it.thoughts || []).length > 0
      const me = USERS[s.user].name
      // мысль сразу в список — сервер записывает так же, как голосовое в боте
      const add = (text: string, voice = false) => dispatch({ type: 'patch', id: it.id, patch: { thoughts: [...(it.thoughts || []), { at: stamp, who: me, text, voice } as Thought] } })
      what = s.user === 'ivan' ? (has ? 'Добавь ещё или отдай заводу — сценарий напишут из твоих слов' : 'Надиктуй, что думаешь про тему — сценарий напишут из твоих слов')
        : has ? 'Иван надиктовал мысли — можно отдать заводу' : 'Ждём мысли Ивана к теме'
      body = fix != null
        ? <FixBox {...fixProps} label="Добавить" placeholder="Что думаешь про тему — своими словами"
            send={t => { if (act(() => add(t), 'Записал', undefined, { a: 'thought', id: it.id, text: t })) setFix(null) }} />
        : <>{canRecord() && <VoiceRecorder id={it.id} primary={!has} onText={t => { add(t, true); toast('Записал'); reload(true) }} />}
            <Button size="lg" variant="outline" className={wide} onClick={() => setFix('')}><PencilLine />{canRecord() ? 'Написать текстом' : 'Добавить мысль'}</Button>
            <Button size="lg" variant={has ? 'default' : 'ghost'} className={wide} onClick={() => move(it.id, 'writing', has ? 'Мысли ушли заводу — сценарий напишут из них' : 'Завод напишет сценарий сам', {}, undefined, { a: 'write', id: it.id })}>
              {has ? <><Check />Это всё — пишите сценарий</> : s.user === 'ivan' ? 'Пишите без моих мыслей' : 'Писать без мыслей Ивана'}</Button></>
      break
    }
    case 'writing':
      what = 'Завод пишет сценарий'
      break
    case 'script_nikita': case 'script_ivan': {
      const toIvan = it.stage === 'script_nikita'
      what = toIvan ? 'Прочитать сценарий. «Ок» — уйдёт Ивану' : 'Прочитать сценарий. «Ок» — завод начнёт сборку'
      body = own
        ? <FixBox {...fixProps} label="Ок → в сборку" placeholder="Первая фраза ролика — своими словами" cancel={() => setOwn(false)}
            send={t => { if (okScript('own', 'свой хук', t)) { setFix(null); setOwn(false); setPick(false) } }} />
        : fix != null
        ? <FixBox {...fixProps} label="Отправить" placeholder="Что поправить: «убери про бюджет, добавь пример с автосервисом»"
            send={t => { if (move(it.id, 'writing', 'Правка уйдёт заводу через 10 с — новая версия вернётся сюда', { running: `правка: «${t}»` }, undefined, { a: 'sedit', id: it.id, text: t })) setFix(null) }} />
        : pick
        ? <><div className="text-sm text-muted-foreground">Какой хук берём?</div>
            {hooks.map((h, n) => <Button key={n} size="lg" variant="outline" className={cn(wide, 'h-auto justify-start py-2.5 text-left whitespace-normal')}
              onClick={() => { setPick(false); okScript(n + 1, `хук ${VN[n] || n + 1}`) }}><span className="font-semibold">{VN[n] || n + 1}</span>{h}</Button>)}
            <Button size="lg" variant="outline" className={wide} onClick={() => { setOwn(true); setFix('') }}><PencilLine />Свой хук</Button>
            <Button size="lg" className={wide} onClick={() => { setPick(false); okScript('all', `все ${hooks.length} хука — тест`) }}>Тест: {hooks.length} версии ролика</Button>
            <Button variant="ghost" className={wide} onClick={() => setPick(false)}>Назад</Button></>
        : <><Button size="lg" variant="success" className={wide} onClick={() => toIvan
              ? move(it.id, 'script_ivan', 'Сценарий уйдёт Ивану через 10 с', {}, undefined, { a: 'sok', id: it.id })
              : hooks.length > 1 && !it.ab ? setPick(true) : okScript()}><Check />{toIvan ? 'Ок → Ивану' : 'Ок → в сборку'}</Button>
            <Button size="lg" variant="outline" className={wide} onClick={() => setFix('')}><PencilLine />Правка</Button>
            <Button variant="ghost" className={wide} onClick={() => move(it.id, 'writing', 'Сценарий перепишут заново через 10 с', {}, undefined, { a: 'sredo', id: it.id })}>Переписать заново</Button></>
      break
    }
    case 'production':
      what = it.failed ? 'Сборка не дошла' : buildStatus(it.build, s.user)
      if (it.build?.step === 'look' && it.build.looks?.length) body = <LookPick it={it} looks={it.build.looks} />
      if (it.failed) body = <Button size="lg" className={wide} onClick={() => act(() => dispatch({ type: 'patch', id: it.id, patch: { failed: undefined, running: 'сборка запущена сейчас (повтор)' } }), 'Сборка запущена заново')}><RotateCw />Повторить</Button>
      break
    case 'review_nikita': case 'review_ivan': {
      const fromIvan = it.stage === 'review_ivan'
      what = marks.length ? `Правок: ${marks.length}. Отправь — завод переделает` : fromIvan ? 'Посмотреть черновик. «Ок» — дальше обложка' : 'Посмотреть черновик. «Ок» — уйдёт Ивану'
      const send = () => {
        const saved = marks
        const text = saved.map(m => `${it.files.length > 1 ? `Версия ${VN[m.v]}, ` : ''}${m.t >= 0 ? `на ${fmtT(m.t)}` : 'ко всему ролику'}: ${m.text}`).join('\n')
        if (move(it.id, 'production', `Правки (${saved.length}) уйдут на автоправку через 10 с`, { running: `автоправка (правок: ${saved.length}), обычно 40–60 мин` },
          () => dispatch({ type: 'setMarks', id: it.id, marks: saved }), { a: 'vedit', id: it.id, text })) dispatch({ type: 'setMarks', id: it.id, marks: [] })
      }
      body = marks.length
        ? <Button size="lg" className={wide} onClick={send}><Send />Отправить правки ({marks.length})</Button>
        : <Button size="lg" variant="success" className={wide} onClick={() => move(it.id, fromIvan ? 'cover' : 'review_ivan', fromIvan ? 'Черновик одобрен — обложка придёт на проверку через 10 с' : 'Черновик уйдёт Ивану через 10 с', {}, undefined, { a: 'vok', id: it.id })}><Check />{fromIvan ? 'Ок → на обложку' : 'Ок → Ивану'}</Button>
      break
    }
    case 'cover':
      what = it.coverFix ? 'Обложку переделывают' : !it.cover ? 'Обложка собирается. Как придёт — её можно будет проверить здесь' : 'Проверить обложку. «Ок» — ролик, обложка и подпись уйдут Ивану и Павлу'
      body = s.user !== 'nikita' || it.coverFix || !it.cover ? null : fix != null
        ? <FixBox {...fixProps} label="Отправить" placeholder="Что поменять: «голову крупнее, слово „Картах“ целиком»"
            send={t => { if (act(() => dispatch({ type: 'patch', id: it.id, patch: { coverFix: t } }), 'Правка обложки уйдёт заводу через 10 с',
              () => { dispatch({ type: 'patch', id: it.id, patch: { coverFix: undefined } }); toast('Отменено, никому не ушло') }, { a: 'cedit', id: it.id, text: t })) setFix(null) }} />
        : <><Button size="lg" variant="success" className={wide} onClick={() => move(it.id, 'ready', 'Ролик, обложка и подпись уйдут Ивану и Павлу через 10 с', {}, undefined, { a: 'cok', id: it.id })}><Check />Ок → Ивану и Павлу</Button>
            <Button size="lg" variant="outline" className={wide} onClick={() => setFix('')}><PencilLine />Правка</Button></>
      break
    case 'check':
      what = 'Вышла ли публикация?'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'published', 'Отмечено: вышла', {}, undefined, { a: 'pub', id: it.id })}>Вышла</Button>
        <Button size="lg" variant="outline" className={wide} onClick={() => move(it.id, 'ready', 'Ставим в план снова', {}, undefined, { a: 'ready', id: it.id })}>Не вышла</Button></>
      break
    case 'ready':
      what = it.date ? `Выложить в Instagram ${ddmm(it.date)}` : 'Выложить в Instagram'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'published', 'Отмечено: выложено', {}, undefined, { a: 'pub', id: it.id })}><Check />Выложил</Button>
        {it.drive ? <Button size="lg" variant="outline" className={wide} asChild><a href={it.drive} target="_blank" rel="noreferrer"><FolderOpen />Исходники на Диске</a></Button>
          : it.files[0] && (LIVE
          ? <Button size="lg" variant="outline" className={wide} onClick={() => download(it.files[0], `${it.id}.mp4`).catch(() => toast('Не удалось скачать ролик. Попробуй ещё раз', 'err'))}><Download />Скачать ролик</Button>
          : <Button size="lg" variant="outline" className={wide} asChild><a href={it.files[0]} download><Download />Скачать ролик</a></Button>)}</>
      break
    case 'published':
      what = it.date ? `Вышло ${ddmm(it.date)}` : 'Вышло'
      break
    case 'rejected':
      what = 'Убрано с доски — не публикуем'
      break
  }

  const drop = !['idea', 'published', 'rejected'].includes(it.stage) &&
    <Button variant="ghost" className={cn(wide, 'text-destructive hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/15')} onClick={() => move(it.id, 'rejected', 'Убрано с доски — публиковать не будем', {}, undefined, { a: 'drop', id: it.id })}><Trash2 />Не публикуем</Button>

  const col = COL_OF[it.stage]
  const at = col ? COLS.findIndex(c => c.id === col) : -1
  return (
    <aside className="sticky top-6 flex flex-col gap-4">
      <section className={cn('rounded-xl border bg-card p-5', mine && it.stage !== 'published' && 'border-primary/60', it.failed && 'border-destructive/60')}>
        <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.08em] uppercase">
          {it.failed ? <span className="flex items-center gap-1.5 text-destructive"><TriangleAlert className="size-4" />Нужен человек</span>
            : mine ? <span className="text-link">Ждут тебя</span>
            : <span className="text-muted-foreground">{who === 'factory' ? 'Работает завод' : whoName ? `Ждём ${whoName}` : 'Статус'}</span>}
          {who && d > 0 && <span className="ml-auto font-normal tracking-normal normal-case text-muted-foreground">ждёт {daysWord(d)}</span>}
        </div>
        <p className="text-lg leading-snug font-semibold">{what}</p>
        {(body || drop) && <div className="mt-5 flex flex-col gap-2">{body}{drop}</div>}
      </section>

      {at >= 0 && (
        <section className="rounded-xl border bg-card p-5">
          <div className="mb-4 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">{it.type === 'post' ? 'Путь карусели' : 'Путь ролика'}</div>
          <ol className="flex flex-col">
            {COLS.map((c, i) => {
              const done = i < at || it.stage === 'published'
              const now = i === at && it.stage !== 'published'
              return (
                <li key={c.id} className="relative flex gap-3 pb-4 last:pb-0">
                  {i < COLS.length - 1 && <span className={cn('absolute top-6 left-[11px] h-[calc(100%-20px)] w-0.5', done ? 'bg-success/60' : 'bg-border')} />}
                  <span className={cn('relative z-10 grid size-6 shrink-0 place-items-center rounded-full border-2 text-[11px]',
                    done ? 'border-success bg-success text-black' : now ? cn('bg-card', TONE[c.id].border, TONE[c.id].text) : 'border-border bg-card')}>
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : <StageIcon col={c.id} className={cn('size-3.5', !now && 'text-muted-foreground')} />}
                  </span>
                  <div className="-mt-0.5">
                    <div className={cn('text-sm', now ? 'font-semibold' : done ? 'text-foreground' : 'text-muted-foreground')}>{c.title}</div>
                    {now && <div className={cn('text-xs', TONE[c.id].text)}>{STATUS[it.stage]}</div>}
                    {now && it.stage === 'production' && <BuildSteps b={it.build} />}
                  </div>
                </li>
              )
            })}
          </ol>
        </section>
      )}
    </aside>
  )
}

export default function Publication() {
  const { id } = useParams()
  const it = useItem(id)
  const nav = useNavigate()
  const back = () => (window.history.length > 2 ? nav(-1) : nav('/board'))
  if (!it) return (
    <Page>
      <Button variant="ghost" className="-ml-3 mb-4" onClick={back}><ArrowLeft />Назад</Button>
      <div className="rounded-xl border bg-card p-8 text-center"><div className="text-lg font-semibold">Публикация не найдена</div><p className="mt-1 text-muted-foreground">Возможно, её уже убрали в архив</p></div>
    </Page>
  )

  const reel = it.type !== 'post'
  const showDraft = reel && !PRE.includes(it.stage) && (!AFTER_REVIEW.includes(it.stage) || it.files.length > 0)
  const showCover = reel && (it.stage === 'cover' || (AFTER_REVIEW.includes(it.stage) && !!it.cover))
  const col = COL_OF[it.stage]
  const meta = [reel ? 'Рилс' : 'Карусель', it.rubric].filter(Boolean).join(' · ')

  return (
    <Page className="max-w-[1480px]">
      <Button variant="ghost" className="-ml-3 mb-4 text-muted-foreground" onClick={back}><ArrowLeft />Назад</Button>
      <header className="mb-7">
        <div className="mb-3 flex items-center gap-3">
          {col && <StageChip col={col}>{COLS.find(c => c.id === col)?.title}</StageChip>}
          <span className="text-sm text-muted-foreground">{meta}</span>
          <DatePick it={it} />
        </div>
        <h1 className="max-w-4xl text-[32px] leading-tight font-semibold tracking-tight text-pretty">{it.title}</h1>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {it.fromBot && <Alert><AlertDescription className="text-foreground">Из бота: {it.fromBot}</AlertDescription></Alert>}
          {it.stage === 'published' && it.instagram && <PostedBlock it={it} />}
          {!reel && <SlidesBlock it={it} />}
          {showCover && it.stage === 'cover' && <CoverBlock it={it} />}
          {showDraft && <DraftBlock it={it} />}
          <ScriptBlocks it={it} />
          <ThoughtsBlock it={it} />
          {it.caption && <Caption text={it.caption} />}
          {showCover && it.stage !== 'cover' && <CoverBlock it={it} />}
          <RefBlock it={it} />
        </div>
        <NextStep it={it} />
      </div>
    </Page>
  )
}
