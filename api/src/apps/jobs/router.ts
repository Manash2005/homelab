import { Router } from 'express'
import { httpError, parseChoice } from '../../core/http.ts'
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

/** What the hub may set. `closed` belongs to the scraper. */
const STATUSES = ['new', 'saved', 'applied', 'hidden'] as const

/** GET reads the Jobs tab; POST with an id and a status changes one row. */
async function askN8n(change?: { id: string; status: string }) {
  const secret = process.env.JOBS_WEBHOOK_SECRET
  if (!secret) throw httpError(503, 'JOBS_WEBHOOK_SECRET is not set. Add it to .env where the hub runs, then restart the hub.')

  let res: Response
  try {
    res = await fetch(`${serviceUrl('N8N_URL')}/webhook/homelab-jobs`, {
      method: change ? 'POST' : 'GET',
      headers: { 'X-Hub-Secret': secret, 'Content-Type': 'application/json' },
      body: change && JSON.stringify(change),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw httpError(502, 'n8n did not answer.')
  }
  if (res.status === 401 || res.status === 403) {
    throw httpError(502, 'n8n rejected the secret. JOBS_WEBHOOK_SECRET must match the Header Auth credential of "Hub: list jobs" in n8n.')
  }
  if (res.status === 404) throw httpError(502, 'The n8n workflow "Hub: list jobs" is not active.')
  return res
}

async function readSheet() {
  const res = await askN8n()
  const rows: unknown = res.ok ? await res.json().catch(() => null) : null
  if (!Array.isArray(rows)) throw httpError(502, 'n8n could not read the Google Sheet.')

  const jobs = rows.map(toJob).filter((job) => job.id && job.title)
  jobs.sort((a, b) => b.fitScore - a.fitScore || b.posted.localeCompare(a.posted))
  return { jobs, readAt: new Date().toISOString() }
}

let cached: { at: number; answer: ReturnType<typeof readSheet> } | undefined

const router = Router()
export default router

async function readJobs() {
  if (!cached || Date.now() - cached.at > CACHE_MS) {
    // Keeping the promise means requests at the same moment share one read.
    cached = { at: Date.now(), answer: readSheet() }
  }
  const current = cached
  try {
    return await current.answer
  } catch (error) {
    if (cached === current) cached = undefined
    throw error
  }
}

router.get('/', async (_req, res) => {
  res.json(await readJobs())
})

router.post('/status', async (req, res) => {
  const { id, status: wanted } = req.body ?? {}
  if (typeof id !== 'string' || !id) throw httpError(400, 'id must be a job id')
  const status = parseChoice(wanted, 'status', STATUSES)
  if (!(await readJobs()).jobs.some((job) => job.id === id)) throw httpError(404, 'This job is not in the sheet.')

  if (!(await askN8n({ id, status })).ok) throw httpError(502, 'n8n could not change the Google Sheet.')
  // Look it up again: the list may have been read afresh while n8n was writing.
  const job = (await readJobs()).jobs.find((job) => job.id === id)
  if (job) job.status = status
  res.json({ id, status })
})
