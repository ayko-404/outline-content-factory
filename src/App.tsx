// Оболочка сервиса — как у «Вирро»: меню слева (активный пункт залит синим), без шапки и служебных строк.
// Панель прототипа — кнопкой в углу, не часть сервиса (ad-hoc, ds/CONTRACT.md)
import { useEffect, useState } from 'react'
import { HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck, Flame, Kanban, LayoutDashboard, Lightbulb, LoaderCircle, LogOut, Moon, Sun, TriangleAlert, WifiOff } from 'lucide-react'
import { StoreProvider, useStore, type Conn, type User } from './store'
import { isMine, SNAP, STAGES, USERS, type Mode } from './data'
import { applyTheme, readTheme, type Theme } from './lib/theme'
import { LIVE } from './lib/api'
import Today from './screens/Today'
import Board from './screens/Board'
import Publication from './screens/Publication'
import Ideas from './screens/Ideas'
import Monitor from './screens/Monitor'
import Feed from './screens/Feed'
import Login from './screens/Login'
import Logo from './ds/Logo'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader, SidebarInset,
  SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
} from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'

function Seg({ on, onClick, children, title }: { on?: boolean; onClick: () => void; children: React.ReactNode; title?: string }) {
  return (
    <button title={title} onClick={onClick} className={cn(
      'rounded-md border px-2 py-0.5 text-xs transition-colors',
      on ? 'border-white bg-white text-neutral-900' : 'border-neutral-600 text-neutral-300 hover:border-neutral-400 hover:text-white',
    )}>{children}</button>
  )
}

// ad-hoc (ds/CONTRACT.md): настройки прототипа — свёрнуты в кнопку в углу, чтобы не мешать сервису
function WirePanel({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { s, dispatch, toast } = useStore()
  const nav = useNavigate()
  const [open, setOpen] = useState(false)
  const i8 = s.items.find(i => i.id === 'i8')
  const G = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex flex-wrap items-center gap-1"><span className="w-16 shrink-0 text-neutral-400">{label}</span>{children}</div>
  )
  return (
    <div className="fixed right-4 bottom-4 z-50 flex flex-col items-end text-xs text-neutral-200">
      {open && (
        <div className="mb-2 flex w-[340px] flex-col gap-2 rounded-xl border border-neutral-700 bg-neutral-900 p-3 shadow-2xl">
          <G label="Тема"><Seg on={theme === 'dark'} onClick={() => setTheme('dark')}>тёмная</Seg><Seg on={theme === 'light'} onClick={() => setTheme('light')}>светлая</Seg></G>
          <G label="Вошёл">{(['nikita', 'ivan', 'pavel'] as User[]).map(u => (
            <Seg key={u} on={s.user === u} onClick={() => dispatch({ type: 'login', user: u })}>{USERS[u].name}</Seg>
          ))}</G>
          <G label="Данные">{([['now', 'сейчас'], ['demo', 'пример'], ['empty', 'пусто']] as [Mode, string][]).map(([m, l]) => (
            <Seg key={m} on={s.mode === m} onClick={() => dispatch({ type: 'mode', mode: m })}>{l}</Seg>
          ))}</G>
          <G label="Связь">{([['ok', 'есть'], ['down', 'нет'], ['bot', 'бот молчит']] as [Conn, string][]).map(([c, l]) => (
            <Seg key={c} on={s.conn === c} onClick={() => dispatch({ type: 'conn', conn: c })}>{l}</Seg>
          ))}</G>
          <G label="Сценки">
            {i8?.stage === 'review_ivan' && (
              <Seg onClick={() => {
                dispatch({ type: 'patch', id: 'i8', patch: { stage: 'cover', since: '2026-12-07 15:00', fromBot: 'Иван нажал «Ок» черновика в боте — теперь обложка ждёт тебя' } })
                toast('Из бота: Иван одобрил черновик → обложка ждёт Никиту', 'bot')
              }}>Иван «Ок» в боте</Seg>
            )}
            <Seg onClick={() => { dispatch({ type: 'logout' }); nav('/login') }}>ссылка устарела</Seg>
          </G>
        </div>
      )}
      <button onClick={() => setOpen(!open)} className="rounded-full border border-neutral-700 bg-neutral-900 px-3 py-1.5 font-medium shadow-lg hover:border-neutral-500">
        {open ? 'Скрыть' : 'Прототип'}
      </button>
    </div>
  )
}

function Banner() {
  const { s, dispatch, toast, reload } = useStore()
  if (s.conn === 'ok') return null
  const down = s.conn === 'down'
  return (
    <Alert variant={down ? 'destructive' : 'default'} className="mx-6 mt-6 w-auto lg:mx-10">
      {down ? <WifiOff /> : <TriangleAlert />}
      <AlertTitle>{down ? 'Нет связи с сервером' : 'Бот не отвечает'}</AlertTitle>
      <AlertDescription className="flex items-center justify-between gap-4">
        {down ? 'Действия не сохранены.' : 'Решения сохраняются, Ивану сообщим, когда бот ответит.'}
        {down && <Button size="sm" variant="outline" onClick={() => { if (LIVE) { dispatch({ type: 'conn', conn: 'ok' }); reload(true) } else { dispatch({ type: 'conn', conn: 'ok' }); toast('Связь есть') } }}>Повторить</Button>}
      </AlertDescription>
    </Alert>
  )
}

const NAV = [
  { to: '/today', label: 'Сегодня', icon: CalendarCheck },
  { to: '/board', label: 'Доска', icon: Kanban },
  { to: '/ideas', label: 'Идеи', icon: Lightbulb },
  { to: '/feed', label: 'Лента вирусных', icon: Flame },
  { to: '/monitor', label: 'Монитор', icon: LayoutDashboard },
]

function AppSidebar({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { s, dispatch, logout } = useStore()
  const nav = useNavigate()
  const loc = useLocation()
  // Счётчик — сколько ждёт твоего решения. Сбои и вопросы завода — общие
  const blocked = new Set(s.questions.flatMap(q => q.blocks))
  const mine = s.items.filter(i => ((i.stage !== 'idea' && isMine(STAGES[i.stage].who, s.user)) || i.failed) && !blocked.has(i.id)).length + s.questions.length
  const counts: Record<string, number> = {
    '/today': mine,
    '/ideas': s.items.filter(i => i.stage === 'idea').length,
    '/feed': s.cards.filter(c => c.status === 'sent' && !c.in_plan).length,
  }
  const active = (to: string) => loc.pathname.startsWith(to) || (to === '/board' && loc.pathname.startsWith('/p/'))
  return (
    <Sidebar collapsible="none" className="sticky top-0 h-svh w-(--sidebar-width) shrink-0 border-r">
      <SidebarHeader className="px-5 pt-6 pb-5">
        <NavLink to="/today" className="flex flex-col gap-1" aria-label="Контент-завод Outline">
          <Logo className="h-5 w-[98px] shrink-0 text-foreground" />
          <span className="text-xs text-muted-foreground">контент-завод</span>
        </NavLink>
      </SidebarHeader>
      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {NAV.map(({ to, label, icon: Icon }) => (
                <SidebarMenuItem key={to}>
                  <SidebarMenuButton asChild isActive={active(to)} size="lg"
                    className="h-11 gap-3 px-3 text-[15px] data-[active=true]:bg-primary data-[active=true]:text-primary-foreground data-[active=true]:hover:bg-primary [&>svg]:size-[18px]!">
                    <NavLink to={to}><Icon /><span>{label}</span></NavLink>
                  </SidebarMenuButton>
                  {counts[to] > 0 && (
                    <SidebarMenuBadge className="top-3 right-2.5 h-5 min-w-5 rounded-full bg-badge px-1.5 text-[11px] font-semibold text-black tabular-nums peer-data-[active=true]/menu-button:text-black">{counts[to]}</SidebarMenuBadge>
                  )}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <span className="mr-auto truncate text-sm font-medium">{USERS[s.user].name}</span>
          {LIVE && <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'} title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun /> : <Moon />}</Button>}
          <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Выйти" title="Выйти" onClick={() => { if (LIVE) logout(); else dispatch({ type: 'logout' }); nav('/login') }}><LogOut /></Button>
        </div>
      </SidebarFooter>
    </Sidebar>
  )
}

function Shell({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { s } = useStore()
  const loc = useLocation()
  if (!s.authed && loc.pathname !== '/login') return <Navigate to="/login" replace />
  if (loc.pathname === '/login') return s.authed ? <Navigate to="/today" replace /> : <Login />
  if (!s.loaded) return (
    <div className="grid min-h-svh place-items-center bg-background p-6 text-center">
      {s.conn === 'down' ? <div className="max-w-sm"><WifiOff className="mx-auto mb-3 size-6 text-muted-foreground" /><div className="text-lg font-semibold">Нет связи с сервером</div>
        <p className="mt-1 text-muted-foreground">Попробуй обновить страницу через минуту. Бот работает как обычно.</p></div>
        : <LoaderCircle className="size-6 animate-spin text-muted-foreground" aria-label="Загружаю" />}
    </div>
  )
  return (
    <SidebarProvider style={{ '--sidebar-width': '16rem' } as React.CSSProperties}>
      <AppSidebar theme={theme} setTheme={setTheme} />
      <SidebarInset className="min-w-0">
        {/* Иван 07.12 дважды принял прототип за рабочий сервис — в демо плашка всегда видна */}
        {!LIVE && <div className="sticky top-0 z-30 border-b border-warning/30 bg-warning/15 px-6 py-2 text-center text-sm text-warning">
          <b className="font-semibold">Прототип будущего сервиса.</b> Данные — копия бота на {SNAP.generated.slice(8, 10)}.{SNAP.generated.slice(5, 7)} {SNAP.generated.slice(11, 16)}, кнопки никуда не отправляют. Работаем по-прежнему в боте.
        </div>}
        <Banner />
        <Routes>
          <Route path="/today" element={<Today />} />
          <Route path="/board" element={<Board />} />
          <Route path="/p/:id" element={<Publication />} />
          <Route path="/ideas" element={<Ideas />} />
          <Route path="/feed/*" element={<Feed />} />
          <Route path="/monitor" element={<Monitor />} />
          <Route path="*" element={<Navigate to="/today" replace />} />
        </Routes>
      </SidebarInset>
    </SidebarProvider>
  )
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(readTheme)
  useEffect(() => applyTheme(theme), [theme])
  return (
    <HashRouter>
      <TooltipProvider>
        <StoreProvider>
          {!LIVE && <WirePanel theme={theme} setTheme={setTheme} />}
          <Shell theme={theme} setTheme={setTheme} />
          <Toaster theme={theme} position="bottom-center" />
        </StoreProvider>
      </TooltipProvider>
    </HashRouter>
  )
}
