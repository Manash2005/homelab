import jobs from './jobs/manifest'
import type { AppManifest } from './types'

/** To add an app: create its folder with a manifest.ts, then add one line here. */
export const apps: AppManifest[] = [jobs]
