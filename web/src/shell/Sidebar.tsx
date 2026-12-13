import { NavLink } from 'react-router'
import { navGroups } from '@/core/nav'
import { cn } from '@/lib/utils'
import { Brand } from './Brand'

/** Desktop navigation (1024px and up). Phones use TabBar. */
export function Sidebar() {
  return (
    <aside className="hidden w-[224px] flex-none flex-col overflow-y-auto rounded-panel bg-muted py-[22px] lg:flex xl:w-[252px]">
      <div className="px-6">
        <Brand />
      </div>
      <nav aria-label="Primary" className="mt-8 grid gap-5">
        {navGroups.map((group) => (
          <section key={group.label} aria-labelledby={`nav-${group.label}`}>
            <h2
              id={`nav-${group.label}`}
              className="px-7 pb-2 text-xs font-medium tracking-[0.06em] text-muted-foreground uppercase"
            >
              {group.label}
            </h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.path}>
                  <NavLink
                    to={item.path}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'relative flex items-center gap-3.5 px-7 py-2.5 text-base transition-colors focus-visible:-outline-offset-2',
                        // The bar on the left edge that marks the current page.
                        'before:absolute before:inset-y-0.5 before:left-0 before:w-[5px] before:scale-y-0 before:rounded-r-md before:bg-brand-700 before:transition-transform before:duration-300',
                        isActive
                          ? 'font-semibold text-foreground before:scale-y-100 [&>svg]:text-brand-text'
                          : 'text-muted-foreground hover:text-foreground',
                      )
                    }
                  >
                    <item.icon aria-hidden="true" className="size-[22px] flex-none" strokeWidth={1.7} />
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </aside>
  )
}
