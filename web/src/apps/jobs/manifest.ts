import { BriefcaseBusiness } from 'lucide-react'
import type { AppManifest } from '../types'

const basePath = '/apps/jobs'

export default {
  id: 'jobs',
  name: 'Jobs',
  icon: BriefcaseBusiness,
  basePath,
  navItems: [{ label: 'Jobs', icon: BriefcaseBusiness, path: basePath }],
  routes: [{ index: true, lazy: async () => ({ Component: (await import('./Jobs')).default }) }],
} satisfies AppManifest
