// Тема сервиса: по умолчанию тёмная (Никита, 07.12.2026). Ставится на <html> до первой отрисовки (main.tsx).
// Ключ 'theme' новый: старый 'wf-style' хранил светлую тему прототипа и перебил бы умолчание.
export type Theme = 'light' | 'dark'
const KEY = 'theme'

export function readTheme(): Theme {
  let v: string | null = null
  try { v = localStorage.getItem(KEY) } catch { /* песочница артефакта может запрещать хранилище */ }
  return v === 'light' ? 'light' : 'dark'
}

export function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('dark', t === 'dark')
  try { localStorage.setItem(KEY, t) } catch { /* см. выше */ }
}
