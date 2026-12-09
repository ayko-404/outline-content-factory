// Каркас страниц сервиса — по референсу «Вирро»: крупный заголовок, плашки-цифры с цветной иконкой, блоки с подписью.
// Служебных подписей нет (Никита 07.12: «нахрена все эти пометки»). Правила — ds/CONTRACT.md
import type { ComponentType, ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { ICON, TONE, type Col } from '@/lib/stage'

export function Page({ className, children }: { wide?: boolean; className?: string; children: ReactNode }) {
  return <div className={cn('w-full max-w-[1680px] px-6 py-7 lg:px-10', className)}>{children}</div>
}

export function Count({ n, className }: { n: number; className?: string }) {
  return <Badge variant="secondary" className={cn('h-6 rounded-full px-2 text-xs tabular-nums', className)}>{n}</Badge>
}

export function PageHeader({ title, count, sub, actions }: { title: ReactNode; count?: number; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-7 flex items-end justify-between gap-6">
      <div className="min-w-0">
        <h1 className="flex items-center gap-3 text-[32px] leading-tight font-semibold tracking-tight">{title}{count ? <Count n={count} className="h-7 px-2.5 text-sm" /> : null}</h1>
        {sub && <p className="mt-1.5 text-[15px] text-muted-foreground">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  )
}

export function Section({ title, count, action, tone, className, children }: { title?: ReactNode; count?: number; action?: ReactNode; tone?: Col; className?: string; children: ReactNode }) {
  return (
    <section className={cn('mb-10', className)}>
      {title && (
        <div className="mb-4 flex items-center gap-2.5">
          {tone && <StageIcon col={tone} className="size-[18px]" />}
          <h2 className="text-lg font-semibold">{title}</h2>
          {count ? <Count n={count} /> : null}
          {action && <div className="ml-auto">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

// Подпись поля
export function Label({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn('mb-1 block text-xs font-medium text-muted-foreground', className)}>{children}</span>
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <div className="mb-3 text-sm leading-relaxed"><Label>{label}</Label>{children}</div>
}

// Плашки-цифры как у «Вирро»: подпись, крупное число, иконка в цветном квадрате
type Icon = ComponentType<{ className?: string }>
const KPI_TONE = {
  blue: 'bg-primary/15 text-link', amber: 'bg-warning/15 text-warning', green: 'bg-success/15 text-success',
  violet: 'bg-st-idea/15 text-st-idea', cyan: 'bg-st-build/15 text-st-build', red: 'bg-destructive/15 text-destructive',
}
export type KpiTone = keyof typeof KPI_TONE

export function Kpis({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('mb-8 grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-4', className)}>{children}</div>
}

export function Kpi({ label, value, sub, icon: I, tone = 'blue', onClick, small }: {
  label: ReactNode; value: ReactNode; sub?: ReactNode; icon: Icon; tone?: KpiTone; onClick?: () => void; small?: boolean
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium text-muted-foreground">{label}</span>
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', KPI_TONE[tone])}><I className="size-[18px]" /></span>
      </div>
      <span className={cn('mt-1 font-semibold tracking-tight tabular-nums', small ? 'text-2xl leading-tight' : 'text-[32px] leading-none')}>{value}</span>
      {sub && <span className="mt-2 truncate text-sm text-muted-foreground">{sub}</span>}
    </>
  )
  const cls = 'flex min-w-0 flex-col rounded-xl border bg-card p-5 text-left'
  return onClick
    ? <button type="button" onClick={onClick} className={cn(cls, 'transition-colors outline-none hover:border-primary/60 focus-visible:border-primary')}>{body}</button>
    : <div className={cls}>{body}</div>
}

// Блок с подписью как «Анализ от ИИ» у «Вирро»: иконка, подпись капсом, текст крупно
export function Block({ icon: I, label, tone, action, className, children }: { icon?: Icon; label: ReactNode; tone?: string; action?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <section className={cn('rounded-xl border bg-card p-5', className)}>
      <div className="mb-3 flex items-center gap-2">
        {I && <I className={cn('size-4', tone || 'text-muted-foreground')} />}
        <h2 className={cn('text-xs font-semibold tracking-[0.08em] uppercase', tone || 'text-muted-foreground')}>{label}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </div>
      <div className="text-[15px] leading-relaxed text-pretty">{children}</div>
    </section>
  )
}

// Иконка этапа цветом этапа: лампочка, лист, завод, глаз, «отправить», галочка
export function StageIcon({ col, className }: { col: Col; className?: string }) {
  const I = ICON[col]
  return <I aria-hidden className={cn('size-3.5 shrink-0', TONE[col].text, className)} strokeWidth={2.25} />
}

// Плашка этапа: иконка и название
export function StageChip({ col, children, className }: { col: Col; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium', TONE[col].bg, TONE[col].text, className)}>
      <StageIcon col={col} className="size-3" />{children}
    </span>
  )
}

// «Твой ход» — единственная залитая плашка: сразу видно, где нужен ты
export function TurnChip({ mine, children }: { mine: boolean; children: ReactNode }) {
  return <span className={cn('inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-medium', mine ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>{children}</span>
}
