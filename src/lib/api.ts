// Связь с сервером (bot/web.py). Сборка для Pages — VITE_LIVE=1: данные только с сервера, по личной ссылке.
// Адрес сервера — в api.json рядом с сайтом: его пишет туннель (bot/web_tunnel.py), адрес меняется при перезапуске.
export const LIVE = import.meta.env.VITE_LIVE === '1'

const KEY = 'outline-token'
let base: string = import.meta.env.VITE_API || ''

// Токен приходит в ссылке ?t=… — кладём в браузер и убираем из адресной строки
export function takeToken(): string | null {
  const u = new URL(window.location.href)
  const t = u.searchParams.get('t')
  if (t) {
    localStorage.setItem(KEY, t)
    u.searchParams.delete('t')
    window.history.replaceState(null, '', u.pathname + u.search + u.hash)
  }
  return localStorage.getItem(KEY)
}
export const token = () => localStorage.getItem(KEY) || ''
export const forget = () => localStorage.removeItem(KEY)

export class ApiError extends Error {
  status: number
  data: Record<string, unknown>
  constructor(status: number, message: string, data: Record<string, unknown> = {}) { super(message); this.status = status; this.data = data }
}

async function apiBase(): Promise<string> {
  if (base) return base
  const r = await fetch(`${import.meta.env.BASE_URL}api.json?ts=${Date.now()}`, { cache: 'no-store' })
  if (!r.ok) throw new ApiError(0, 'Сервер не настроен')
  base = String((await r.json()).api || '').replace(/\/$/, '')
  if (!base) throw new ApiError(0, 'Сервер не настроен')
  return base
}

export async function api<T = Record<string, unknown>>(path: string, init: RequestInit = {}): Promise<{ status: number; data: T | null; etag: string | null }> {
  let r: Response
  try {
    const b = await apiBase()
    r = await fetch(b + path, { ...init, headers: { Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json', 'ngrok-skip-browser-warning': '1', ...(init.headers || {}) } })
  } catch (e) {
    if (!import.meta.env.VITE_API) base = ''   // туннель мог смениться — в следующий раз перечитаем api.json
    throw e instanceof ApiError ? e : new ApiError(0, 'Нет связи с сервером')
  }
  if (r.status === 304) return { status: 304, data: null, etag: r.headers.get('ETag') }
  const data = await r.json().catch(() => ({}))
  if (!r.ok && r.status !== 409) throw new ApiError(r.status, data.error || `Ошибка ${r.status}`, data)
  return { status: r.status, data: data as T, etag: r.headers.get('ETag') }
}

// Ролики и кадры отдаёт сервер: media/… → полный адрес с токеном (тег <video> не умеет заголовки)
export const media = (p: string | null | undefined) => (LIVE && p && p.startsWith('media/') ? `${base}/${p}?t=${encodeURIComponent(token())}` : p || null)

// Скачать ролик: прямая ссылка на сервер упёрлась бы в страницу-предупреждение ngrok, а чужой адрес браузер
// не скачивает по атрибуту download — берём файл запросом и отдаём как свой
export async function download(url: string, name: string) {
  const r = await fetch(url, { headers: { 'ngrok-skip-browser-warning': '1' } })
  if (!r.ok) throw new ApiError(r.status, 'Не удалось скачать')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(await r.blob())
  a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}

// Мысли голосом с сайта: запись из браузера → сервер расшифровывает тем же whisper, что голосовые в боте (bot/web.py → h_voice)
export async function uploadVoice(id: string, blob: Blob): Promise<string> {
  let r: Response
  try {
    const b = await apiBase()
    r = await fetch(`${b}/api/voice?id=${encodeURIComponent(id)}`, {
      method: 'POST', body: blob,
      headers: { Authorization: `Bearer ${token()}`, 'Content-Type': blob.type || 'audio/webm', 'ngrok-skip-browser-warning': '1' },
    })
  } catch {
    if (!import.meta.env.VITE_API) base = ''
    throw new ApiError(0, 'Нет связи с сервером — запись не ушла')
  }
  const data = await r.json().catch(() => ({}))
  if (!r.ok || !data.ok) throw new ApiError(r.status, data.error || `Ошибка ${r.status}`, data)
  return String(data.text || '')
}
