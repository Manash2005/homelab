import { Outlet, useLocation } from 'react-router'
import { OfflineBanner } from './OfflineBanner'
import { Sidebar } from './Sidebar'
import { TabBar } from './TabBar'
import { TopBar } from './TopBar'

/**
 * Three rounded panels: sidebar, top bar, main.
 * On desktop only the main panel scrolls; on phones the whole page does.
 */
export function Shell() {
  const { pathname } = useLocation()

  return (
    <div className="mx-auto flex min-h-dvh max-w-[100rem] gap-3.5 p-2.5 sm:p-3.5 lg:h-dvh lg:overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 sm:gap-3.5">
        <TopBar />
        {/*
          Keyed by path so each page starts scrolled to the top. `relative` keeps
          absolutely positioned children (sr-only text) inside this scroll area.
        */}
        <main
          key={pathname}
          className="relative min-w-0 flex-1 animate-in rounded-[22px] bg-muted px-2.5 pt-6 pb-28 duration-300 fade-in sm:rounded-panel sm:px-[22px] lg:min-h-0 lg:overflow-y-auto lg:pb-[22px]"
        >
          <OfflineBanner />
          <Outlet />
        </main>
      </div>
      <TabBar />
    </div>
  )
}
