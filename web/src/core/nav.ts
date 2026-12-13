import { Activity, LayoutDashboard, Settings, Workflow } from 'lucide-react'
import { apps } from '@/apps/registry'
import type { NavItem } from '@/apps/types'

/** Core pages. These are also the fixed tabs in the phone tab bar. */
export const coreNav: NavItem[] = [
  { label: 'Overview', icon: LayoutDashboard, path: '/', end: true },
  { label: 'Health & Logs', shortLabel: 'Health', icon: Activity, path: '/health' },
  { label: 'Automations', icon: Workflow, path: '/automations' },
]

/** Everything else. On phones these sit behind the "More" tab. */
export const moreNav: { label: string; items: NavItem[] }[] = [
  { label: 'Apps', items: apps.flatMap((app) => app.navItems) },
  { label: 'General', items: [{ label: 'Settings', icon: Settings, path: '/settings' }] },
]

export const navGroups = [{ label: 'Core', items: coreNav }, ...moreNav]
