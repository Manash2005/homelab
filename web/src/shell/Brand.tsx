import { Server } from 'lucide-react'

export function Brand() {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span className="grid size-10 flex-none place-items-center rounded-[13px] bg-brand-gradient text-primary-foreground">
        <Server aria-hidden="true" className="size-5" strokeWidth={1.9} />
      </span>
      <span className="truncate text-[20px] font-semibold tracking-[-0.03em] lg:text-[22px]">Home Lab</span>
    </span>
  )
}
