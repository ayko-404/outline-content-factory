import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ds/fonts.css'
import './index.css'
import App from './App.tsx'
import { applyTheme, readTheme } from './lib/theme'
import { LIVE } from './lib/api'

// Тему ставим до первой отрисовки, иначе при загрузке мигают цвета
applyTheme(readTheme())

// Живой режим: сначала service worker (public-live/sw.js) — он пропускает видео и картинки мимо страницы-предупреждения ngrok
async function swReady() {
  if (!LIVE || !('serviceWorker' in navigator)) return
  try {
    await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`)
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller)
      await new Promise(ok => { navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true }); setTimeout(ok, 3000) })
  } catch { /* без него работает всё, кроме медиа */ }
}

swReady().then(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
))
