import { Ellipsis, X } from 'lucide-react'
import { useRef } from 'react'
import { matchPath, NavLink, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { coreNav, moreNav } from '@/core/nav'
import { cn } from '@/lib/utils'

const tabClass = (active: boolean) =>
  cn(
    'flex h-14 w-full flex-col items-center justify-center gap-1 rounded-full text-[11.5px] leading-none font-semibold transition-colors sm:text-[12.5px]',
    active ? 'bg-brand-gradient text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
  )

/** Phone and tablet navigation (below 1024px): core tabs, plus a sheet for the rest. */
export function TabBar() {
  // A native modal <dialog> gives the focus trap, Escape and backdrop for free.
  const sheet = useRef<HTMLDialogElement>(null)
  const close = () => sheet.current?.close()

  const { pathname } = useLocation()
  const current = moreNav.flatMap((g) => g.items).find((item) => matchPath({ path: item.path, end: false }, pathname))

  return (
    <>
      <nav
        aria-label="Primary"
        className="fixed inset-x-0 bottom-3 z-40 flex justify-center px-4 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="grid w-full max-w-[360px] grid-cols-4 gap-1 rounded-full border bg-card p-1.5 shadow-[0_18px_40px_-14px_rgb(19_26_21/0.35)]">
          {coreNav.map((item) => (
            <li key={item.path}>
              <NavLink to={item.path} end={item.end} className={({ isActive }) => tabClass(isActive)}>
                <item.icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
                {item.shortLabel ?? item.label}
              </NavLink>
            </li>
          ))}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => sheet.current?.showModal()}
              className={tabClass(current !== undefined)}
            >
              <Ellipsis aria-hidden="true" className="size-5" strokeWidth={1.8} />
              More
              {current && <span className="sr-only">, showing {current.label}</span>}
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        ref={sheet}
        aria-label="More pages"
        // A click on the backdrop targets the dialog itself, not its content.
        onClick={(e) => e.target === e.currentTarget && close()}
        className="mx-auto mt-auto mb-[calc(92px+env(safe-area-inset-bottom))] w-[calc(100%-2rem)] max-w-[360px] rounded-[22px] bg-card text-foreground shadow-card backdrop:bg-black/40"
      >
        <div className="p-2.5">
          <div className="flex items-center justify-between pl-3">
            <h2 className="font-semibold">More</h2>
            <Button variant="ghost" size="icon" onClick={close} aria-label="Close">
              <X aria-hidden="true" className="size-[18px]" />
            </Button>
          </div>
          {moreNav.map((group) => (
            <nav key={group.label} aria-labelledby={`more-${group.label}`}>
              <h3
                id={`more-${group.label}`}
                className="px-3 pt-2 pb-1.5 text-[11px] font-medium tracking-[0.06em] text-muted-foreground uppercase"
              >
                {group.label}
              </h3>
              <ul className="grid gap-0.5">
                {group.items.map((item) => (
                  <li key={item.path}>
                    <NavLink
                      to={item.path}
                      end={item.end}
                      onClick={close}
                      className={({ isActive }) =>
                        cn(
                          'flex h-12 items-center gap-3 rounded-[14px] px-3 transition-colors focus-visible:-outline-offset-2',
                          isActive
                            ? 'bg-brand-soft font-semibold [&>svg]:text-brand-text'
                            : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                        )
                      }
                    >
                      <item.icon aria-hidden="true" className="size-5 flex-none" strokeWidth={1.8} />
                      {item.label}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </dialog>
    </>
  )
}
