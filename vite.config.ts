import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// base './' — сборка открывается из любой папки (артефакт, туннель)
// VITE_LIVE=1 — живой сервис для Pages: снимок данных и медиа в сборку не попадают, всё приходит с сервера по личной ссылке
export default defineConfig(({ mode }) => {
  const live = loadEnv(mode, process.cwd(), '').VITE_LIVE === '1' || process.env.VITE_LIVE === '1'
  return {
    base: './',
    publicDir: live ? 'public-live' : 'public',
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: '@', replacement: path.resolve(__dirname, './src') },
        ...(live ? [{ find: /^\.\/data\/snapshot\.json$/, replacement: path.resolve(__dirname, './src/data/empty.json') }] : []),
      ],
    },
  }
})
