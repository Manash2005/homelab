import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Page({
  title,
  description,
  actions,
  children,
}: {
  title: string
  description: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <>
      <title>{`${title} · Home Lab`}</title>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 px-1 sm:mb-6 sm:px-0">
        <div>
          <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[34px] xl:text-[38px]">
            {title}
          </h1>
          <p className="mt-1.5 text-muted-foreground">{description}</p>
        </div>
        {actions && <div className="flex flex-wrap gap-2.5">{actions}</div>}
      </div>
      {children}
    </>
  )
}

export function Card({ title, className, children }: { title?: string; className?: string; children: ReactNode }) {
  return (
    <section className={cn('min-w-0 rounded-card bg-card p-[18px] shadow-card sm:p-5', className)}>
      {title && <h2 className="mb-3 text-[18px] font-medium tracking-[-0.02em]">{title}</h2>}
      {children}
    </section>
  )
}

/** Hatched block for content that is empty, unknown or still loading. */
export function Hatch({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn('rounded-xl bg-hatch opacity-40', className)} />
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <Card>
      <Hatch className="h-32 sm:h-44" />
      <div className="mt-4 text-muted-foreground">{children}</div>
    </Card>
  )
}
