import { Router } from 'express'
import { httpError } from '../../core/http.ts'
import { serviceUrl } from '../../core/services.ts'

const TIMEOUT_MS = 30_000
const CACHE_MS = 5 * 60_000

const text = (value: unknown) => String(value ?? '').trim()

/** One row of the Jobs tab. The sheet can be edited by hand, so nothing is taken on trust. */
function toJob(row: Record<string, unknown>) {
  const link = text(row.link)
  return {
    id: text(row.id),
    fitScore: Number(row.fit_score) || 0,
    status: text(row.status) || 'new',
    title: text(row.title),
    company: text(row.company),
    location: text(row.location),
    remote: text(row.remote) === 'yes',
    level: text(row.level),
    tags: text(row.tags).split(',').map((tag) => tag.trim()).filter(Boolean),
    reason: text(row.reason),
    salary: text(row.salary),
    posted: text(row.posted),
    link: /^https?:\/\//i.test(link) ? link : null,
    /** The job board type: himalayas, greenhouse, lever or ashby. */
    source: text(row.source).split(':')[0],
  }
}

async function readSheet() {
  const secret = process.env.JOBS_WEBHOOK_SECRET
  if (!secret) throw httpError(503, 'JOBS_WEBHOOK_SECRET is not set. Add it to .env where the hub runs, then restart the hub.')

  let res: Response
  try {
    res = await fetch(`${serviceUrl('N8N_URL')}/webhook/homelab-jobs`, {
      headers: { 'X-Hub-Secret': secret },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw httpError(502, 'n8n did not answer.')
  }
  if (res.status === 401 || res.status === 403) {
    throw httpError(502, 'n8n rejected the secret. JOBS_WEBHOOK_SECRET must match the Header Auth credential of "Hub: list jobs" in n8n.')
  }
  if (res.status === 404) throw httpError(502, 'The n8n workflow "Hub: list jobs" is not active.')
  const rows: unknown = res.ok ? await res.json().catch(() => null) : null
  if (!Array.isArray(rows)) throw httpError(502, 'n8n could not read the Google Sheet.')

  const jobs = rows.map(toJob).filter((job) => job.id && job.title)
  jobs.sort((a, b) => b.fitScore - a.fitScore || b.posted.localeCompare(a.posted))
  return { jobs, readAt: new Date().toISOString() }
}

let cached: { at: number; answer: ReturnType<typeof readSheet> } | undefined

const router = Router()
export default router

router.get('/', async (_req, res) => {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    // Keeping the promise means requests at the same moment share one read.
    cached = { at: Date.now(), answer: readSheet() }
  }
  const current = cached
  try {
    res.json(await current.answer)
  } catch (error) {
    if (cached === current) cached = undefined
    throw error
  }
})
