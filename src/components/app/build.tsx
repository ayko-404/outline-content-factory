// Сборка ролика по шагам: где сейчас и кого ждём (Никита 08.12, реф — доска «Подготовка контента» в шаблоне «Контент-база»).
// Данные — сервер (bot/web.py → build_info): образ у Ивана → очередь → голос → двойник → монтаж → проверка.
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import { BUILD_STEPS, buildIndex, NOW, type Build, type User } from '../../data'

function minutes(since?: string | null): number | null {
  if (!since) return null
  const m = Math.round((NOW.getTime() - new Date(since.replace(' ', 'T')).getTime()) / 60000)
  return m >= 0 ? m : null
}
const dur = (m: number) => (m < 60 ? `${m} мин` : `${Math.floor(m / 60)} ч ${m % 60} мин`)

/** Одна строка: что происходит со сборкой сейчас — с точки зрения того, кто вошёл. */
export function buildStatus(b: Build | undefined, user: User): string {
  if (!b) return 'Завод собирает'
  switch (b.step) {
    case 'look': return user === 'nikita' ? `Ждём Ивана: выбор образа до ${b.until}` : `Выбери образ до ${b.until}. Не выберешь — снимем в предложенном`
    case 'queue': return b.kind === 'edit' ? 'Правка в очереди — начнём через минуту' : 'В очереди — начнём через минуту'
    case 'stuck': return user === 'nikita' ? 'Сборка не дошла — доделаем в чате с Claude' : 'Сборка не дошла — ждём Никиту'
    case 'send': return 'Черновик готов — отправляем'
    default: {
      const k = buildIndex(b)
      const m = minutes(b.since)
      const step = k >= 0 ? `${BUILD_STEPS[k].label} · ${k + 1} из ${BUILD_STEPS.length}` : b.kind === 'edit' ? 'Правка: готовимся' : 'Готовимся'
      return `${step}${m != null ? ` · идёт ${dur(m)}` : ''}`
    }
  }
}

/** Полоска из четырёх шагов: пройдено — залито, текущий — мигает. Для карточки доски; пока ждём образ или очередь — не нужна. */
export function BuildBar({ b, className }: { b: Build | undefined; className?: string }) {
  const k = buildIndex(b)
  if (!b || ['look', 'queue', 'stuck'].includes(b.step)) return null
  return (
    <div className={cn('grid grid-cols-4 gap-1', className)} title={BUILD_STEPS.map(s => s.label).join(' → ')} aria-label={`Шаги сборки: ${BUILD_STEPS.map(s => s.label).join(', ')}`}>
      {BUILD_STEPS.map((s, n) => (
        <span key={s.id} className={cn('h-1.5 rounded-full', n < k ? 'bg-st-build' : n === k ? 'animate-pulse bg-st-build/70' : 'bg-st-build/15')} />
      ))}
    </div>
  )
}

/** Подшаги под «Сборкой» в пути ролика на странице публикации. */
export function BuildSteps({ b }: { b: Build | undefined }) {
  const k = buildIndex(b)
  const live = b && !['look', 'queue', 'stuck'].includes(b.step)
  return (
    <ol className="mt-2 flex flex-col gap-1.5">
      {BUILD_STEPS.map((s, n) => (
        <li key={s.id} className={cn('flex items-center gap-2 text-xs', n < k ? 'text-foreground' : n === k && live ? 'font-medium text-st-build' : 'text-muted-foreground')}>
          <span className={cn('grid size-3.5 place-items-center rounded-full border',
            n < k ? 'border-success bg-success text-black' : n === k && live ? 'animate-pulse border-st-build bg-st-build/30' : 'border-border')}>
            {n < k && <Check className="size-2.5" strokeWidth={3} />}
          </span>
          {s.label}
        </li>
      ))}
    </ol>
  )
}
