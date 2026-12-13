import type { Router } from 'express'
import placeholder from './placeholder/router.ts'

/** Each router is mounted at /api/apps/<id>. Ids match web/src/apps. */
export const apps: { id: string; router: Router }[] = [{ id: 'placeholder', router: placeholder }]
