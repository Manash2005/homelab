import { CircleCheck, CircleHelp, CircleX, Info, TriangleAlert, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Level, Status } from './api'

type Look = { label: string; icon: LucideIcon; soft: string; ink: string }

const good = { soft: 'bg-brand-soft', ink: 'text-brand-text' }
const warn = { soft: 'bg-warn-soft', ink: 'text-warn' }
const bad = { soft: 'bg-danger-soft', ink: 'text-danger' }

export const statusLook: Record<Status | 'unknown', Look> = {
  up: { label: 'Up', icon: CircleCheck, ...good },
  degraded: { label: 'Degraded', icon: TriangleAlert, ...warn },
  down: { label: 'Down', icon: CircleX, ...bad },
  unknown: { label: 'No data', icon: CircleHelp, soft: 'bg-muted', ink: 'text-muted-foreground' },
}

const levelLook: Record<Level, Look> = {
  info: { label: 'Info', icon: Info, ...good },
  warn: { label: 'Warning', icon: TriangleAlert, ...warn },
  error: { label: 'Error', icon: CircleX, ...bad },
}

// Amber and rose are hard to tell apart by colour, so an icon always goes with them.
export function StatusBadge({ status }: { status: Status | null }) {
  const { label, icon: Icon, soft, ink } = statusLook[status ?? 'unknown']
  return (
    <span className={cn('inline-flex flex-none items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1.5 text-[13px] font-medium', soft)}>
      <Icon aria-hidden="true" className={cn('size-4', ink)} strokeWidth={2.2} />
      {label}
    </span>
  )
}

export function LevelIcon({ level }: { level: Level }) {
  const { label, icon: Icon, soft, ink } = levelLook[level]
  return (
    <span className={cn('grid size-8 flex-none place-items-center rounded-full', soft)}>
      <Icon aria-hidden="true" className={cn('size-[18px]', ink)} strokeWidth={2} />
      <span className="sr-only">{label}</span>
    </span>
  )
}
