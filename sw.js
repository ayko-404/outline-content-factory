// Бесплатный ngrok показывает браузеру страницу-предупреждение на GET-запросы без заголовка
// ngrok-skip-browser-warning (ngrok.com/docs/faq/browser-warning, 08.12.2026). Теги <video> и <img> заголовки
// ставить не умеют — этот service worker добавляет его ко всем запросам к серверу завода. Range сохраняется — перемотка работает.
const NGROK = /\.ngrok(-free)?\.(app|dev)$/
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', e => {
  const r = e.request
  if (r.method !== 'GET' || !NGROK.test(new URL(r.url).hostname)) return
  const h = new Headers()
  for (const k of ['authorization', 'content-type', 'if-none-match', 'range', 'accept']) { const v = r.headers.get(k); if (v) h.set(k, v) }
  h.set('ngrok-skip-browser-warning', '1')
  e.respondWith(fetch(r.url, { headers: h, mode: 'cors', credentials: 'omit', cache: r.cache === 'only-if-cached' ? 'default' : r.cache }))
})
