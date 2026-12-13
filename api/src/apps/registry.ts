import type { Router } from 'express'
import jobs from './jobs/router.ts'

/** Each router is mounted at /api/apps/<id>. Ids match web/src/apps. */
export const apps: { id: string; router: Router }[] = [{ id: 'jobs', router: jobs }]
