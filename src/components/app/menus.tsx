// Меню — узкая полоса слева, иконка над подписью, как таб-бар iOS (реф Никиты — Revolut, веб; 08.12 вариант A стал основным,
// копия вариантов A/Б и переключателя — .tmp/looks-variants-2026-12-08/). Функции прежние: разделы с жёлтыми цифрами,
// «Своя тема» пунктиром (Никита: «акценты сливаются» с активным пунктом), «Аккаунты» с подписчиками и изменением за день
// (Никита: «будем вести не только инсту, но и Threads и YouTube»), имя, тема, выход.
import { type ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CalendarCheck, CalendarDays, Flame, Kanban, LayoutDashboard, Lightbulb, LogOut, Moon, Plus, Sun, type LucideIcon } from 'lucide-react'
import { useStore } from '../../store'
import { isFresh, isMine, num, plural, SNAP, USERS, whoOf } from '../../data'
import { LIVE } from '@/lib/api'
import type { Theme } from '@/lib/theme'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
// Аватар аккаунта — с официальной страницы встраивания профиля Instagram (08.12.2026), 150×150
import igOutline from '@/assets/ig-outline_geomarketing.jpg'

export const NAV: { to: string; label: string; short: string; icon: LucideIcon }[] = [
  { to: '/today', label: 'Сегодня', short: 'Сегодня', icon: CalendarCheck },
  { to: '/board', label: 'Доска', short: 'Доска', icon: Kanban },
  { to: '/plan', label: 'Контент-план', short: 'План', icon: CalendarDays },
  { to: '/ideas', label: 'Идеи', short: 'Идеи', icon: Lightbulb },
  { to: '/feed', label: 'Лента вирусных', short: 'Лента', icon: Flame },
  { to: '/monitor', label: 'Монитор', short: 'Монитор', icon: LayoutDashboard },
]

// Цифра у пункта — сколько ждёт твоего решения. Сбои и вопросы завода — общие
export function useNav() {
  const { s } = useStore()
  const loc = useLocation()
  const blocked = new Set(s.questions.flatMap(q => q.blocks))
  const mine = s.items.filter(i => ((i.stage !== 'idea' && isMine(whoOf(i), s.user)) || i.failed) && !blocked.has(i.id)).length + s.questions.length
  const counts: Record<string, number> = {
    '/today': mine,
    '/ideas': s.items.filter(i => i.stage === 'idea' && isMine(whoOf(i), s.user)).length,   // цифра — тому, кто решает (Иван)
    '/feed': s.cards.filter(isFresh).length,
  }
  const active = (to: string) => loc.pathname.startsWith(to) || (to === '/board' && loc.pathname.startsWith('/p/'))
  return { counts, active }
}

// Тема, выход и первая буква имени — столбиком внизу полосы
function SideFooter({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const { s, dispatch, logout } = useStore()
  const nav = useNavigate()
  const name = USERS[s.user].name
  return (
    <div className="flex flex-col items-center gap-1">
      {LIVE && (
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'} title={theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun /> : <Moon />}</Button>
      )}
      <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label="Выйти" title="Выйти"
        onClick={() => { if (LIVE) logout(); else dispatch({ type: 'logout' }); nav('/login') }}><LogOut /></Button>
      <span className="mt-1 grid size-8 place-items-center rounded-full bg-muted text-xs font-semibold" title={name}>{name[0]}</span>
    </div>
  )
}

// Наш аккаунт — круг с синим «O» из логотипа
const Mark = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="-4 22 136 70" aria-hidden>
    <path d="M96.435 26.1752C113.554 26.1752 127.432 40.2072 127.432 57.5166C127.432 74.826 113.554 88.858 96.435 88.858H30.997C13.8778 88.858 0 74.826 0 57.5166C0 40.2072 13.8778 26.1752 30.997 26.1752H96.435ZM30.3082 44.2836C23.0801 44.2836 17.2205 50.2082 17.2205 57.5166C17.2205 64.825 23.0801 70.7496 30.3082 70.7496H97.1239C104.352 70.7496 110.211 64.825 110.211 57.5166C110.211 50.2082 104.352 44.2836 97.1239 44.2836H30.3082Z" fill="#2878EE" fillRule="evenodd" />
  </svg>
)

function useFollowers() {
  const days = Object.keys(SNAP.own?.daily || {}).sort()
  const now = SNAP.own?.followers ?? null
  const was = days.length > 1 ? SNAP.own.daily[days[days.length - 2]].followers : null
  return { now, delta: now != null && was != null ? now - was : null }
}

// Площадка значком на аватаре аккаунта — фирменный значок площадки (Никита 08.12: «реальной иконкой, чтобы заметнее»)
const PLATFORM: Record<string, { name: string; glyph: ReactNode }> = {
  instagram: {
    name: 'Instagram',
    glyph: (
      <svg viewBox="0 0 24 24" className="size-full" aria-hidden>
        <defs>
          <radialGradient id="ig-grad" cx="0.3" cy="1.07" r="1.2">
            <stop offset="0" stopColor="#fdf497" /><stop offset="0.1" stopColor="#fdf497" />
            <stop offset="0.5" stopColor="#fd5949" /><stop offset="0.68" stopColor="#d6249f" /><stop offset="1" stopColor="#285aeb" />
          </radialGradient>
        </defs>
        <rect width="24" height="24" rx="6.5" fill="url(#ig-grad)" />
        <rect x="5" y="5" width="14" height="14" rx="4.2" fill="none" stroke="#fff" strokeWidth="1.8" />
        <circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" strokeWidth="1.8" />
        <circle cx="16.3" cy="7.7" r="1.05" fill="#fff" />
      </svg>
    ),
  },
}

function useAccounts() {
  const f = useFollowers()
  return [{ platform: 'instagram', handle: SNAP.own?.account || 'outline_geomarketing', avatar: igOutline, followers: f.now, delta: f.delta, to: '/monitor' }]
}

const Badge = ({ n }: { n: number }) => (
  <span className="absolute -top-1.5 -right-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-badge px-1 text-[11px] font-bold text-black tabular-nums ring-2 ring-background">{n}</span>
)

const tile = 'relative grid h-8 w-11 place-items-center rounded-[10px] transition-colors'
const cap = 'text-[11px] leading-tight font-medium'

export function AppRail({ theme, setTheme }: { theme: Theme; setTheme: (t: Theme) => void }) {
  const nav = useNavigate()
  const { counts, active } = useNav()
  const accounts = useAccounts()
  return (
    <nav aria-label="Разделы" className="sticky top-0 flex h-svh w-[88px] shrink-0 flex-col items-center py-5">
      <NavLink to="/today" aria-label="Контент-завод Outline" className="logo-tile mb-5 grid size-10 place-items-center">
        <Mark className="w-7" />
      </NavLink>
      <button type="button" onClick={() => nav('/ideas', { state: { add: true } })} className="group flex w-[80px] flex-col items-center gap-1 py-1.5">
        <span className={cn(tile, 'border border-dashed border-muted-foreground/50 text-foreground group-hover:border-link group-hover:text-link')}><Plus className="size-[18px]" /></span>
        <span className={cn(cap, 'text-muted-foreground group-hover:text-foreground')}>Своя тема</span>
      </button>
      <span className="my-3 h-px w-8 bg-border" />
      <div className="flex flex-col gap-1.5">
        {NAV.map(n => {
          const on = active(n.to)
          const c = counts[n.to]
          return (
            <NavLink key={n.to} to={n.to} title={n.label} aria-label={c ? `${n.label}, ${c}` : n.label} className="group flex w-[80px] flex-col items-center gap-1 py-1.5">
              <span className={cn(tile, on ? 'bg-foreground/14 text-foreground' : 'text-muted-foreground group-hover:bg-foreground/7 group-hover:text-foreground')}>
                <n.icon className="size-[19px]" />
                {!!c && <Badge n={c} />}
              </span>
              <span className={cn(cap, on ? 'text-foreground' : 'text-muted-foreground group-hover:text-foreground')}>{n.short}</span>
            </NavLink>
          )
        })}
      </div>
      <div className="mt-auto flex flex-col items-center gap-4">
        <div className="flex flex-col items-center gap-2">
          <span className={cn(cap, 'text-muted-foreground')}>Аккаунты</span>
          {accounts.map(a => (
            <NavLink key={a.platform + a.handle} to={a.to} className="flex flex-col items-center gap-2 rounded-xl px-2 py-1 hover:bg-foreground/7"
              title={`@${a.handle}` + (a.followers != null ? ` · ${num(a.followers)} ${plural(a.followers, ['подписчик', 'подписчика', 'подписчиков'])}` : '')}>
              <span className="relative size-10 shrink-0">
                <img src={a.avatar} alt="" className="size-10 rounded-full object-cover ring-1 ring-foreground/20" />
                <span className="absolute -right-2.5 -bottom-1 size-[18px] overflow-hidden rounded-[6px] ring-2 ring-background" title={PLATFORM[a.platform].name}>{PLATFORM[a.platform].glyph}</span>
              </span>
              {a.followers != null && <span className={cn(cap, 'text-muted-foreground tabular-nums')}>
                {num(a.followers)}{a.delta != null && a.delta !== 0 && <> <span className={a.delta > 0 ? 'text-success' : 'text-destructive'} title="за день">{a.delta > 0 ? `+${a.delta}` : `−${-a.delta}`}</span></>}
              </span>}
            </NavLink>
          ))}
        </div>
        <SideFooter theme={theme} setTheme={setTheme} />
      </div>
    </nav>
  )
}
