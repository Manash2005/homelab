import { ChevronDown } from 'lucide-react'
import type { ReactNode } from 'react'

export function Select({ label, value, onChange, children }: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
}) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-muted-foreground">
      {label}
      <span className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-11 appearance-none rounded-full border bg-card pr-10 pl-4 text-sm font-medium text-foreground"
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2"
        />
      </span>
    </label>
  )
}
