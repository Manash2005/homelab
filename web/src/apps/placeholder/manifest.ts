import { Blocks } from 'lucide-react'
import type { AppManifest } from '../types'

const basePath = '/apps/placeholder'

export default {
  id: 'placeholder',
  name: 'Placeholder',
  icon: Blocks,
  basePath,
  navItems: [{ label: 'Placeholder', icon: Blocks, path: basePath }],
  routes: [
    { index: true, lazy: async () => ({ Component: (await import('./Home')).default }) },
  ],
} satisfies AppManifest
