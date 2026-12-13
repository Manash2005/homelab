import {
  CircleCheck,
  CircleDashed,
  CircleHelp,
  CirclePause,
  CircleX,
  Info,
  LoaderCircle,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Level, RunStep, Status } from './api'

type Look = { label: string; icon: LucideIcon; soft: string; ink: string }

const good = { soft: 'bg-brand-soft', ink: 'text-brand-text' }
const warn = { soft: 'bg-warn-soft', ink: 'text-warn' }
const bad = { soft: 'bg-danger-soft', ink: 'text-danger' }
const quiet = { soft: 'bg-muted', ink: 'text-muted-foreground' }

export const statusLook: Record<Status | 'unknown', Look> = {
  up: { label: 'Up', icon: CircleCheck, ...good },
  degraded: { label: 'Degraded', icon: TriangleAlert, ...warn },
  down: { label: 'Down', icon: CircleX, ...bad },
  unknown: { label: 'No data', icon: CircleHelp, ...quiet },
}

const levelLook: Record<Level, Look> = {
  info: { label: 'Info', icon: Info, ...good },
  warn: { label: 'Warning', icon: TriangleAlert, ...warn },
  error: { label: 'Error', icon: CircleX, ...bad },
}

/** n8n's run states. Anything not listed falls back to "Unknown". */
const runLook: Record<string, Look> = {
  success: { label: 'Succeeded', icon: CircleCheck, ...good },
  error: { label: 'Failed', icon: CircleX, ...bad },
  crashed: { label: 'Crashed', icon: CircleX, ...bad },
  running: { label: 'Running', icon: LoaderCircle, ...quiet },
  new: { label: 'Queued', icon: LoaderCircle, ...quiet },
  waiting: { label: 'Waiting', icon: CirclePause, ...quiet },
  canceled: { label: 'Canceled', icon: CirclePause, ...quiet },
}

// Amber and rose are hard to tell apart by colour, so an icon always goes with them.
function Badge({ look: { label, icon: Icon, soft, ink } }: { look: Look }) {
  return (
    <span className={cn('inline-flex flex-none items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1.5 text-[13px] font-medium text-foreground', soft)}>
      <Icon aria-hidden="true" className={cn('size-4', ink)} strokeWidth={2.2} />
      {label}
    </span>
  )
}

export const StatusBadge = ({ status }: { status: Status | null }) => <Badge look={statusLook[status ?? 'unknown']} />

export const RunBadge = ({ status }: { status: string | null }) => (
  <Badge
    look={
      status === null
        ? { label: 'Never run', icon: CircleDashed, ...quiet }
        : (runLook[status] ?? { label: 'Unknown', icon: CircleHelp, ...quiet })
    }
  />
)

const stepLook: Record<RunStep['status'], Look> = {
  success: { label: 'Succeeded', icon: CircleCheck, ...good },
  warn: { label: 'Some requests failed', icon: TriangleAlert, ...warn },
  error: { label: 'Failed', icon: CircleX, ...bad },
  skipped: { label: 'Did not run', icon: CircleDashed, ...quiet },
}

export function StepIcon({ status }: { status: RunStep['status'] }) {
  const { label, icon: Icon, ink } = stepLook[status]
  return (
    <span className="flex-none" title={label}>
      <Icon aria-hidden="true" className={cn('size-5', ink)} strokeWidth={2} />
      <span className="sr-only">{label}:</span>
    </span>
  )
}

export const ActiveBadge = ({ active }: { active: boolean }) => (
  <Badge
    look={
      active
        ? { label: 'Active', icon: CircleCheck, ...good }
        : { label: 'Inactive', icon: CirclePause, ...quiet }
    }
  />
)

export function LevelIcon({ level }: { level: Level }) {
  const { label, icon: Icon, soft, ink } = levelLook[level]
  return (
    <span className={cn('grid size-8 flex-none place-items-center rounded-full', soft)}>
      <Icon aria-hidden="true" className={cn('size-[18px]', ink)} strokeWidth={2} />
      <span className="sr-only">{label}</span>
    </span>
  )
}
