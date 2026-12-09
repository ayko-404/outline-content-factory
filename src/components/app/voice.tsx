// Мысли голосом прямо на сайте (Никита 08.12: «надиктовать мысли … тоже в сервисе»).
// Запись — MediaRecorder в браузере, расшифровка — на сервере тем же whisper, что голосовые в боте (bot/web.py → h_voice).
import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, Mic, RotateCw, Square } from 'lucide-react'
import { ApiError, LIVE, uploadVoice } from '@/lib/api'
import { Button } from '@/components/ui/button'

type Phase = 'idle' | 'asking' | 'rec' | 'sending' | 'error'
const MAX_S = 15 * 60          // дольше — останавливаем сами: расшифровка длинной записи на сервере идёт минуты
const MIN_MS = 1200            // случайное нажатие — не запись
const TYPES = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm']
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export const canRecord = () => typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

export function VoiceRecorder({ id, primary, onText }: { id: string; primary: boolean; onText: (text: string) => void }) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [sec, setSec] = useState(0)
  const [err, setErr] = useState('')
  const rec = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const chunks = useRef<Blob[]>([])
  const started = useRef(0)
  const cancelled = useRef(false)
  const blob = useRef<Blob | null>(null)   // не ушла — можно отправить ещё раз, не записывая заново

  const release = () => { stream.current?.getTracks().forEach(t => t.stop()); stream.current = null }
  useEffect(() => () => { cancelled.current = true; if (rec.current?.state === 'recording') rec.current.stop(); release() }, [])

  useEffect(() => {
    if (phase !== 'rec' && phase !== 'sending') return
    const t0 = Date.now()
    setSec(0)
    const t = setInterval(() => setSec(Math.floor((Date.now() - t0) / 1000)), 500)
    return () => clearInterval(t)
  }, [phase])

  useEffect(() => { if (phase === 'rec' && sec >= MAX_S) rec.current?.stop() }, [phase, sec])

  const send = async (b: Blob) => {
    setPhase('sending'); setErr('')
    try {
      const text = LIVE ? await uploadVoice(id, b) : await new Promise<string>(r => setTimeout(() => r('Голосовая заметка: здесь будет расшифровка записи'), 1500))
      blob.current = null
      setPhase('idle')
      onText(text)
    } catch (e) {
      const st = e instanceof ApiError ? e.status : 0
      if (st === 409 || st === 422) blob.current = null   // тема ушла дальше или слов не разобрать — повтор той же записи не поможет
      setErr(e instanceof Error ? e.message : 'Не получилось')
      setPhase('error')
    }
  }

  const start = async () => {
    setErr(''); setPhase('asking'); cancelled.current = false
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch (e) {
      const name = e instanceof DOMException ? e.name : ''
      setErr(name === 'NotAllowedError' ? 'Браузер не дал микрофон. Разреши доступ у адресной строки или напиши текстом'
        : name === 'NotFoundError' ? 'Микрофон не найден. Подключи его или напиши текстом' : 'Микрофон не включился. Напиши текстом')
      setPhase('error'); return
    }
    const type = TYPES.find(t => MediaRecorder.isTypeSupported(t))
    const r = new MediaRecorder(stream.current, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 })
    chunks.current = []
    r.ondataavailable = e => { if (e.data.size) chunks.current.push(e.data) }
    r.onstop = () => {
      release()
      if (cancelled.current) { setPhase('idle'); return }
      if (Date.now() - started.current < MIN_MS) { setErr('Запись слишком короткая — запиши ещё раз'); setPhase('error'); return }
      const b = new Blob(chunks.current, { type: r.mimeType || type || 'audio/webm' })
      blob.current = b
      send(b)
    }
    rec.current = r
    started.current = Date.now()
    r.start(1000)
    setPhase('rec')
  }
  const stop = () => rec.current?.state === 'recording' && rec.current.stop()
  const cancel = () => { cancelled.current = true; stop() }

  if (phase === 'rec') return (
    <div className="flex flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
      <div className="flex items-center gap-2 text-sm font-medium" role="status" aria-live="polite">
        <span className="size-2.5 animate-pulse rounded-full bg-destructive" />Идёт запись
        <span className="ml-auto font-mono tabular-nums">{mmss(sec)}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <Button size="lg" onClick={stop}><Square className="fill-current" />Готово</Button>
        <Button size="lg" variant="ghost" onClick={cancel}>Отмена</Button>
      </div>
    </div>
  )
  if (phase === 'sending') return (
    <Button size="lg" variant="outline" className="w-full" disabled>
      <LoaderCircle className="animate-spin" />Расшифровываю<span className="ml-1 font-mono tabular-nums text-muted-foreground">{mmss(sec)}</span>
    </Button>
  )
  return (
    <div className="flex flex-col gap-2">
      {phase === 'error' && <p className="rounded-lg border border-destructive/40 px-3 py-2 text-sm" role="alert">{err}</p>}
      {phase === 'error' && blob.current
        ? <Button size="lg" className="w-full" onClick={() => blob.current && send(blob.current)}><RotateCw />Отправить запись ещё раз</Button>
        : <Button size="lg" variant={primary ? 'default' : 'outline'} className="w-full" disabled={phase === 'asking'} onClick={start}>
            <Mic />{phase === 'asking' ? 'Жду доступ к микрофону' : phase === 'error' ? 'Записать заново' : primary ? 'Записать голосом' : 'Добавить голосом'}
          </Button>}
    </div>
  )
}
