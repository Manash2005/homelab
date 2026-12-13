import { Moon, Sun } from 'lucide-react'
import { matchPath, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { navGroups } from '@/core/nav'
import { Brand } from './Brand'

function toggleTheme() {
  const dark = document.documentElement.classList.toggle('dark')
  localStorage.setItem('hub-theme', dark ? 'dark' : 'light')
}

export function TopBar() {
  const { pathname } = useLocation()
  const group = navGroups.find((g) =>
    g.items.some((item) => matchPath({ path: item.path, end: item.end ?? false }, pathname)),
  )

  return (
    <header className="flex items-center justify-between gap-3 rounded-[22px] bg-muted p-2.5 sm:rounded-panel sm:px-4 sm:py-3">
      <div className="min-w-0 lg:hidden">
        <Brand />
      </div>
      <p className="hidden px-2 text-muted-foreground lg:block">{group?.label}</p>
      {/* The icons swap in CSS, so the button needs no theme state of its own. */}
      <Button
        variant="ghost"
        size="icon"
        onClick={toggleTheme}
        aria-label="Toggle dark theme"
        className="bg-card hover:bg-accent dark:hover:bg-accent"
      >
        <Moon aria-hidden="true" className="size-5 dark:hidden" strokeWidth={1.8} />
        <Sun aria-hidden="true" className="hidden size-5 dark:block" strokeWidth={1.8} />
      </Button>
    </header>
  )
}
