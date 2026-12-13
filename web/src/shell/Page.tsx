import type { ReactNode } from 'react'

export function Page({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <>
      <title>{`${title} · Home Lab`}</title>
      <div className="mb-5 px-1 sm:mb-6 sm:px-0">
        <h1 className="text-[30px] leading-[1.1] font-semibold tracking-[-0.035em] sm:text-[34px] xl:text-[38px]">
          {title}
        </h1>
        <p className="mt-1.5 text-muted-foreground">{description}</p>
      </div>
      {children}
    </>
  )
}

export function EmptyState({ children }: { children: ReactNode }) {
  return (
    <section className="rounded-card bg-card p-[18px] shadow-card sm:p-5">
      <div aria-hidden="true" className="h-32 rounded-xl bg-hatch opacity-40 sm:h-44" />
      <p className="mt-4 text-muted-foreground">{children}</p>
    </section>
  )
}
