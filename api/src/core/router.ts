import { Router } from 'express'
import { addEvent, LEVELS, listEvents } from './events.ts'
import { healthHistory, latestHealth } from './health.ts'
import { httpError, parseChoice, parseInteger } from './http.ts'
import { getRun, listExecutions, listWorkflows, RUN_STATUSES } from './n8n.ts'
import { getServices } from './services.ts'

const router = Router()
export default router

/** A service id, `hub`, `n8n` or an app id. */
function parseSource(value: unknown) {
  if (typeof value !== 'string' || !/^[a-z0-9-]{1,40}$/.test(value)) {
    throw httpError(400, 'source must be 1-40 characters: a-z, 0-9 or -')
  }
  return value
}

/** The hub's own health endpoint. */
router.get('/ping', (_req, res) => {
  res.json({ status: 'ok' })
})

router.get('/health', (_req, res) => {
  res.json(latestHealth())
})

router.get('/health/history', (req, res) => {
  const hours = parseInteger(req.query.hours, 'hours', 24, 168)
  const bucketHours = parseInteger(req.query.bucketHours, 'bucketHours', 1, hours)
  if (hours % bucketHours !== 0) throw httpError(400, 'hours must be a multiple of bucketHours')
  let ids = getServices().map((service) => service.id)
  if (req.query.service !== undefined) ids = ids.filter((id) => id === req.query.service)
  if (ids.length === 0) throw httpError(404, 'Unknown service')
  res.json(ids.map((id) => ({ service: id, buckets: healthHistory(id, hours, bucketHours) })))
})

router.get('/events', (req, res) => {
  const { level, source, limit } = req.query
  res.json(
    listEvents({
      level: level === undefined ? undefined : parseChoice(level, 'level', LEVELS),
      source: source === undefined ? undefined : parseSource(source),
      limit: parseInteger(limit, 'limit', 50, 200),
    }),
  )
})

router.post('/events', (req, res) => {
  const { level = 'info', source, title, detail } = req.body ?? {}
  if (typeof title !== 'string' || !title.trim() || title.length > 200) {
    throw httpError(400, 'title must be 1-200 characters')
  }
  if (detail !== undefined && (typeof detail !== 'object' || detail === null || Array.isArray(detail))) {
    throw httpError(400, 'detail must be a JSON object')
  }
  res
    .status(201)
    .json(addEvent({ level: parseChoice(level, 'level', LEVELS), source: parseSource(source), title: title.trim(), detail }))
})

router.get('/n8n/workflows', async (_req, res) => {
  res.json(await listWorkflows())
})

router.get('/n8n/executions', async (req, res) => {
  const { status, limit } = req.query
  res.json(
    await listExecutions({
      status: status === undefined ? undefined : parseChoice(status, 'status', RUN_STATUSES),
      limit: parseInteger(limit, 'limit', 20, 100),
    }),
  )
})

router.get('/n8n/executions/:id', async (req, res) => {
  if (!/^\d{1,15}$/.test(req.params.id)) throw httpError(400, 'The run id must be a number')
  res.json(await getRun(req.params.id))
})
