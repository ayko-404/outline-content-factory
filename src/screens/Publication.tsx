// Публикация: слева — содержимое отдельными блоками (хук, текст, призыв, для сборки, подпись, референс, черновик, обложка),
// справа — одна панель «что сделать сейчас» с главной кнопкой и путём ролика по этапам (как Assembly, Cofounder, TikTok Studio в Mobbin;
// блоки — как «Анализ от ИИ» у «Вирро»). Никита 07.12: «отдельный блок для хука, отдельный для текста… нет единой линии, что делать».
// Всё, что уходит Ивану, отменяется 10 с. Решить может любой из троих
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft, Check, Clapperboard, Copy, Download, ExternalLink, FileText, Image as ImageIcon, Megaphone, Mic, MousePointerClick,
  Pause, PencilLine, Play, Plus, RotateCw, Send, Trash2, TriangleAlert, Wrench, X,
} from 'lucide-react'
import { useItem, useStore } from '../store'
import { download, LIVE } from '@/lib/api'
import { cardByKey, daysSince, daysWord, ddmm, fmtX, hhmm, isMine, num, STAGES, type Item } from '../data'
import { Block, Page, StageChip } from '@/components/app/page'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { COL_OF, COLS, STATUS, TONE, quote } from '@/lib/stage'

const VN = ['А', 'Б', 'В']
const PRE = ['idea', 'thoughts', 'writing', 'script_nikita', 'script_ivan', 'rejected']
const AFTER_REVIEW = ['cover', 'check', 'ready', 'published']
const BOT = 'https://t.me/outline_zavod_bot'
const fmtT = (t: number) => (t < 0 ? 'весь ролик' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`)
const hookVersion = (it: Item, line: string) => (it.hooks || []).findIndex(h => line.includes(h.replace(/\.$/, '')))

// Сценарий из бота → части: хуки, текст, призыв, заметки для сборки
function parseScript(text: string) {
  const hooks: { kind: string; text: string; line: string }[] = []
  const body: string[] = []
  const meta: Record<string, string> = {}
  for (const l of text.split('\n')) {
    const h = l.match(/^Хук \d+\s*(?:\(([^)]*)\))?:\s*(.*)$/)
    if (h) { hooks.push({ kind: h[1] || '', text: h[2], line: l }); continue }
    const m = l.match(/^(Призыв|Кодовое слово|Кому перешлют|Скрин-момент):\s*(.*)$/)
    if (m) { meta[m[1]] = m[2].replace(/\s*—\s*для нас, не озвучивается$/, ''); continue }
    body.push(l)
  }
  return { hooks, body: body.join('\n').trim(), meta }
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

// «[проверить: …]» — метка завода для Ивана: подсвечиваем, а не показываем сырыми скобками
function Marked({ text }: { text: string }) {
  return <>{text.split(/(\[проверить:[^\]]*\])/).map((p, i) => p.startsWith('[проверить:')
    ? <span key={i} className="mx-0.5 rounded bg-warning/15 px-1.5 py-0.5 text-[13px] font-medium whitespace-nowrap text-warning">{p.slice(1, -1)}</span>
    : p)}</>
}

// Иван 07.12: «прикольно было бы тут руками что-то править — мне может не нравиться одно слово». Нажал на строку — правишь на месте,
// Enter сохраняет как есть (ИИ не переписывает), Esc — отмена. Сохранение — через act: 10 с на отмену, как всё, что уходит дальше.
function EditLine({ value, editable, onSave, className }: { value: string; editable: boolean; onSave: (v: string) => void; className?: string }) {
  const [v, setV] = useState<string | null>(null)
  if (!editable) return <p className={className}><Marked text={value} /></p>
  if (v != null) {
    const save = () => { const t = v.replace(/\s*\n\s*/g, ' ').trim(); if (t && t !== value) onSave(t); setV(null) }
    return (
      <div className="-mx-2 flex flex-col gap-2 rounded-lg bg-muted/40 p-2">
        <Textarea autoFocus rows={Math.max(2, Math.ceil(v.length / 64))} value={v} onChange={e => setV(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); save() } if (e.key === 'Escape') setV(null) }} />
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={save}><Check />Сохранить</Button>
          <Button size="sm" variant="ghost" onClick={() => setV(null)}>Отмена</Button>
          <span className="ml-auto text-xs text-muted-foreground">Enter — сохранить · Esc — отмена</span>
        </div>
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
  const text = it.script?.text
  if (!text) {
    const wait = it.stage === 'thoughts' ? 'Сценария пока нет — ждём мысли Ивана голосом.' : it.stage === 'writing' ? 'Завод пишет сценарий.' : ''
    if (!wait && !it.text) return null
    return (
      <Block icon={FileText} label={it.text ? 'Текст ролика' : 'Сценарий'}>
        {wait && <p className="text-muted-foreground">{wait}</p>}
        {it.text && <p className={cn('max-w-[62ch] whitespace-pre-wrap', wait && 'mt-3')}>{it.text}</p>}
      </Block>
    )
  }
  const { hooks, body, meta } = parseScript(text)
  const { act, dispatch, toast } = useStore()
  const editable = it.stage === 'script_nikita' || it.stage === 'script_ivan'
  const sc = it.script!
  // заменить одну строку сценария; было → стало уходит в журнал правок (в боте — «✍️ Поправлю сам»)
  const saveLine = (line: string, next: string) => {
    const prev = sc
    const lines = text.split('\n'); const k = lines.indexOf(line)
    if (k < 0) return
    lines[k] = next
    act(() => dispatch({ type: 'patch', id: it.id, patch: { script: { ...sc, text: lines.join('\n'), hand: (sc.hand || 0) + 1 } } }),
      'Сохранено как есть — ИИ не переписывает',
      () => { dispatch({ type: 'patch', id: it.id, patch: { script: prev } }); toast('Правка отменена') },
      { a: 'sself', id: it.id, text: lines.join('\n') })
  }
  const hint = editable && <span className="text-xs font-normal tracking-normal text-muted-foreground normal-case">{sc.hand ? `поправлено руками: ${sc.hand}` : 'нажми на строку, чтобы поправить'}</span>
  return (
    <>
      {hooks.length > 0 && (
        <Block icon={MousePointerClick} label={hooks.length > 1 ? `Хук · ${hooks.length} версии` : 'Хук'} tone="text-link" action={hint}>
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
      <Block icon={FileText} label="Текст сценария" action={hint}>
        <div className="flex max-w-[62ch] flex-col gap-1 text-pretty">{body.split('\n').filter(l => l.trim()).map((l, i) => <EditLine key={l + i} value={l} editable={editable} className="py-0.5" onSave={t => saveLine(l, t)} />)}</div>
      </Block>
      {(meta['Призыв'] || meta['Кодовое слово']) && (
        <Block icon={Megaphone} label="Призыв" tone="text-success">
          <EditLine value={meta['Призыв'] || ''} editable={editable && !!meta['Призыв']} className="max-w-[62ch]" onSave={t => { const l = text.split('\n').find(x => x.startsWith('Призыв:')); if (l) saveLine(l, 'Призыв: ' + t) }} />
          {meta['Кодовое слово'] && <p className="mt-3 text-sm text-muted-foreground">Кодовое слово <b className="ml-1 rounded-md bg-success/15 px-2 py-0.5 font-semibold text-success">{meta['Кодовое слово']}</b></p>}
        </Block>
      )}
      {(meta['Кому перешлют'] || meta['Скрин-момент']) && (
        <Block icon={Wrench} label="Для сборки — не озвучивается">
          <div className="flex flex-col gap-3 text-sm">
            {meta['Кому перешлют'] && <div><div className="mb-0.5 font-medium">Кому перешлют</div><p className="text-muted-foreground">{meta['Кому перешлют']}</p></div>}
            {meta['Скрин-момент'] && <div><div className="mb-0.5 font-medium">Скрин-момент</div><p className="text-muted-foreground">{meta['Скрин-момент']}</p></div>}
          </div>
        </Block>
      )}
    </>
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
        {c.thumb && <img className="aspect-[9/16] w-24 shrink-0 rounded-lg object-cover" src={c.thumb} alt="" />}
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
          {marks.length === 0 && pending == null && canMark && <p className="text-muted-foreground">Останови видео там, где нужна правка, и нажми «Правка».</p>}
          {marks.map((m, i) => (
            <div key={i} className="flex items-start gap-3 rounded-lg border px-3 py-2.5">
              <button className="font-semibold text-link tabular-nums" onClick={() => { setV(m.v); setTimeout(() => seek(m.t), 50) }}>{fmtT(m.t)}</button>
              <span className="text-xs leading-6 text-muted-foreground">{VN[m.v]}</span>
              <span className="flex-1">{m.text}</span>
              {canMark && <Button variant="ghost" size="icon-xs" aria-label="Удалить правку" onClick={() => dispatch({ type: 'unmark', id: it.id, index: i })}><X /></Button>}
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
    <Block icon={ImageIcon} label={it.stage === 'cover' ? 'Обложка' : 'Обложка · утверждена'} tone={it.stage === 'cover' ? 'text-st-review' : undefined}>
      <div className="flex gap-5">
        {it.cover ? <img className="aspect-[9/16] w-52 rounded-lg object-cover" src={it.cover} alt="" />
          : <p className="text-muted-foreground">Обложка собирается.</p>}
        {it.coverFix && <p className="text-muted-foreground">Переделываем: «{it.coverFix}»</p>}
      </div>
    </Block>
  )
}

// Правая панель: что сделать сейчас — одна главная кнопка; ниже путь ролика по этапам
function NextStep({ it }: { it: Item }) {
  const { s, move, act, dispatch, toast } = useStore()
  const [fix, setFix] = useState<string | null>(null)
  const [pick, setPick] = useState(false)
  const marks = s.marks[it.id] || []
  const hooks = it.script ? parseScript(it.script.text).hooks.map(h => h.text) : []
  // «Ок» Ивана: несколько хуков — сначала выбрать один или собрать тест всех (как в боте)
  const okScript = (hook?: number | 'all', what?: string) => move(it.id, 'production', `Сценарий одобрен${what ? `, ${what}` : ''} — сборка начнётся через 10 с`,
    { running: 'сборка в очереди' }, undefined, { a: 'sok', id: it.id, ...(hook !== undefined ? { hook } : {}) })
  // обложки ещё нет или её переделывают — ход завода, а не человека
  const who = it.stage === 'cover' && (!it.cover || it.coverFix) ? 'factory' : STAGES[it.stage].who
  const mine = isMine(who, s.user)
  const whoName = who === 'ivan' ? 'Ивана' : who === 'nikita' ? 'Никиту' : ''
  const d = daysSince(it.since)

  const FixBox = ({ placeholder, send, label }: { placeholder: string; send: (t: string) => void; label: string }) => (
    <div className="flex flex-col gap-2">
      <Textarea autoFocus rows={4} placeholder={placeholder} value={fix || ''} onChange={e => setFix(e.target.value)} />
      <div className="grid grid-cols-2 gap-2">
        <Button size="lg" disabled={!(fix || '').trim()} onClick={() => send((fix || '').trim())}><Send />{label}</Button>
        <Button size="lg" variant="ghost" onClick={() => setFix(null)}>Отмена</Button>
      </div>
    </div>
  )

  let what = ''
  let body: React.ReactNode = null
  const wide = 'w-full'
  switch (it.stage) {
    case 'idea':
      what = 'Решить, берём ли тему'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'writing', 'Взяли рилсом — завод напишет сценарий сам', {}, undefined, { a: 'take', id: it.id })}>Берём рилсом</Button>
        <Button size="lg" variant="outline" className={wide} onClick={() => move(it.id, 'rejected', 'Тема убрана в «Не берём»', {}, undefined, { a: 'reject', id: it.id })}>Не берём</Button></>
      break
    case 'thoughts':
      what = 'Иван надиктовывает мысли к теме голосом'
      body = <Button size="lg" variant="outline" className={wide} asChild><a href={BOT} target="_blank" rel="noreferrer"><Mic />Надиктовать в боте</a></Button>
      break
    case 'writing':
      what = 'Завод пишет сценарий'
      break
    case 'script_nikita': case 'script_ivan': {
      const toIvan = it.stage === 'script_nikita'
      what = toIvan ? 'Прочитать сценарий. «Ок» — уйдёт Ивану' : 'Прочитать сценарий. «Ок» — завод начнёт сборку'
      body = fix != null
        ? <FixBox label="Отправить" placeholder="Что поправить: «убери про бюджет, добавь пример с автосервисом»"
            send={t => { if (move(it.id, 'writing', 'Правка уйдёт заводу через 10 с — новая версия вернётся сюда', { running: `правка: «${t}»` }, undefined, { a: 'sedit', id: it.id, text: t })) setFix(null) }} />
        : pick
        ? <><div className="text-sm text-muted-foreground">Какой хук берём?</div>
            {hooks.map((h, n) => <Button key={n} size="lg" variant="outline" className={cn(wide, 'h-auto justify-start py-2.5 text-left whitespace-normal')}
              onClick={() => { setPick(false); okScript(n + 1, `хук ${VN[n] || n + 1}`) }}><span className="font-semibold">{VN[n] || n + 1}</span>{h}</Button>)}
            <Button size="lg" className={wide} onClick={() => { setPick(false); okScript('all', `все ${hooks.length} хука — тест`) }}>Тест: {hooks.length} версии ролика</Button>
            <Button variant="ghost" className={wide} onClick={() => setPick(false)}>Назад</Button></>
        : <><Button size="lg" className={wide} onClick={() => toIvan
              ? move(it.id, 'script_ivan', 'Сценарий уйдёт Ивану через 10 с', {}, undefined, { a: 'sok', id: it.id })
              : hooks.length > 1 && !it.ab ? setPick(true) : okScript()}><Check />{toIvan ? 'Ок → Ивану' : 'Ок → в сборку'}</Button>
            <Button size="lg" variant="outline" className={wide} onClick={() => setFix('')}>Правка</Button>
            <Button variant="ghost" className={wide} onClick={() => move(it.id, 'writing', 'Сценарий перепишут заново через 10 с', {}, undefined, { a: 'sredo', id: it.id })}>Переписать заново</Button></>
      break
    }
    case 'production':
      what = it.failed ? 'Сборка не дошла' : 'Завод собирает ролик'
      body = it.failed && <Button size="lg" className={wide} onClick={() => act(() => dispatch({ type: 'patch', id: it.id, patch: { failed: undefined, running: 'сборка запущена сейчас (повтор)' } }), 'Сборка запущена заново')}><RotateCw />Повторить</Button>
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
        : <Button size="lg" className={wide} onClick={() => move(it.id, fromIvan ? 'cover' : 'review_ivan', fromIvan ? 'Черновик одобрен — обложка придёт на проверку через 10 с' : 'Черновик уйдёт Ивану через 10 с', {}, undefined, { a: 'vok', id: it.id })}><Check />{fromIvan ? 'Ок → на обложку' : 'Ок → Ивану'}</Button>
      break
    }
    case 'cover':
      what = it.coverFix ? 'Обложку переделывают' : !it.cover ? 'Обложка собирается. Как придёт — её можно будет проверить здесь' : 'Проверить обложку. «Ок» — ролик, обложка и подпись уйдут Ивану и Павлу'
      body = it.coverFix || !it.cover ? null : fix != null
        ? <FixBox label="Отправить" placeholder="Что поменять: «голову крупнее, слово „Картах“ целиком»"
            send={t => { if (act(() => dispatch({ type: 'patch', id: it.id, patch: { coverFix: t } }), 'Правка обложки уйдёт заводу через 10 с',
              () => { dispatch({ type: 'patch', id: it.id, patch: { coverFix: undefined } }); toast('Отменено, никому не ушло') }, { a: 'cedit', id: it.id, text: t })) setFix(null) }} />
        : <><Button size="lg" className={wide} onClick={() => move(it.id, 'ready', 'Ролик, обложка и подпись уйдут Ивану и Павлу через 10 с', {}, undefined, { a: 'cok', id: it.id })}><Check />Ок → Ивану и Павлу</Button>
            <Button size="lg" variant="outline" className={wide} onClick={() => setFix('')}>Правка</Button></>
      break
    case 'check':
      what = 'Вышла ли публикация?'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'published', 'Отмечено: вышла', {}, undefined, { a: 'pub', id: it.id })}>Вышла</Button>
        <Button size="lg" variant="outline" className={wide} onClick={() => move(it.id, 'ready', 'Ставим в план снова', {}, undefined, { a: 'ready', id: it.id })}>Не вышла</Button></>
      break
    case 'ready':
      what = it.date ? `Выложить в Instagram ${ddmm(it.date)}` : 'Выложить в Instagram'
      body = <><Button size="lg" className={wide} onClick={() => move(it.id, 'published', 'Отмечено: выложено', {}, undefined, { a: 'pub', id: it.id })}><Check />Выложил</Button>
        {it.files[0] && (LIVE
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
    <Button variant="ghost" className={cn(wide, 'text-muted-foreground')} onClick={() => move(it.id, 'rejected', 'Убрано с доски — публиковать не будем', {}, undefined, { a: 'drop', id: it.id })}><Trash2 />Не публикуем</Button>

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
                    {done ? <Check className="size-3.5" strokeWidth={3} /> : now ? <span className={cn('size-2 rounded-full', TONE[c.id].dot)} /> : null}
                  </span>
                  <div className="-mt-0.5">
                    <div className={cn('text-sm', now ? 'font-semibold' : done ? 'text-foreground' : 'text-muted-foreground')}>{c.title}</div>
                    {now && <div className={cn('text-xs', TONE[c.id].text)}>{STATUS[it.stage]}</div>}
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
  const meta = [reel ? 'Рилс' : 'Карусель', it.date ? `выход ${ddmm(it.date)}` : '', it.rubric].filter(Boolean).join(' · ')

  return (
    <Page className="max-w-[1480px]">
      <Button variant="ghost" className="-ml-3 mb-4 text-muted-foreground" onClick={back}><ArrowLeft />Назад</Button>
      <header className="mb-7">
        <div className="mb-3 flex items-center gap-3">
          {col && <StageChip col={col}>{COLS.find(c => c.id === col)?.title}</StageChip>}
          <span className="text-sm text-muted-foreground">{meta}</span>
        </div>
        <h1 className="max-w-4xl text-[32px] leading-tight font-semibold tracking-tight text-pretty">{it.title}</h1>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-6">
        <div className="flex min-w-0 flex-col gap-4">
          {it.fromBot && <Alert><AlertDescription className="text-foreground">Из бота: {it.fromBot}</AlertDescription></Alert>}
          {showCover && it.stage === 'cover' && <CoverBlock it={it} />}
          {showDraft && <DraftBlock it={it} />}
          <ScriptBlocks it={it} />
          {it.caption && <Caption text={it.caption} />}
          {showCover && it.stage !== 'cover' && <CoverBlock it={it} />}
          <RefBlock it={it} />
        </div>
        <NextStep it={it} />
      </div>
    </Page>
  )
}
