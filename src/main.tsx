import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './ds/fonts.css'
import './index.css'
import App from './App.tsx'
import { applyTheme, readTheme } from './lib/theme'

// Тему ставим до первой отрисовки, иначе при загрузке мигают цвета
applyTheme(readTheme())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
