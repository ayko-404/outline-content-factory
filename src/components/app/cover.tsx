import type { Card } from '../../data'
import { cn } from '@/lib/utils'

// Обложка карточки: кадр ролика или картинка поста. У поста картинки нет вовсе (текст; видео, которое Telegram в вебе
// не показывает) — разведка сохраняет аватар автора, и обложка собирается из него: размытый фон и аватар в круге
export function Cover({ c, className }: { c: Card; className?: string }) {
  if (c.avatar) return (
    <div className={cn('relative overflow-hidden bg-black', className)}>
      <img className="absolute inset-0 size-full scale-150 object-cover opacity-60 blur-2xl" src={c.thumb!} alt="" />
      <img className="absolute top-[36%] left-1/2 aspect-square w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-full object-cover ring-[3px] ring-white/15" src={c.thumb!} alt="" />
    </div>
  )
  return <img className={cn('object-cover', className)} src={c.thumb!} alt="" loading="lazy" />
}
