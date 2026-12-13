import type { LucideIcon } from 'lucide-react'
import type { RouteObject } from 'react-router'

export interface NavItem {
  label: string
  /** Used in the phone tab bar when `label` is too long for it. */
  shortLabel?: string
  icon: LucideIcon
  path: string
  /** Highlight only on an exact path match, not on child paths. */
  end?: boolean
}

export interface AppManifest {
  id: string
  name: string
  icon: LucideIcon
  /** `/apps/<id>` */
  basePath: string
  /** Sidebar and phone menu entries. `path` is absolute. */
  navItems: NavItem[]
  /** Paths are relative to `basePath`. Use `lazy` so each app is its own bundle. */
  routes: RouteObject[]
}
