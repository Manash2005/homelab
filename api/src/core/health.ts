import { db } from './db.ts'
import { addEvent, type Level } from './events.ts'
import { getServices, type Service } from './services.ts'

const CHECK_EVERY_MS = 60_000
const TIMEOUT_MS = 5_000
const SLOW_MS = 2_000
const HOUR_MS = 3_600_000
const KEEP_MS = 7 * 24 * HOUR_MS

type Status = 'up' | 'degraded' | 'down'

export interface CheckResult {
  status: Status
  latencyMs: number | null
  detail: Record<string, unknown>
}

/** What a healthy body looks like, per service kind. */
const isExpected: Record<Service['kind'], (body: any) => boolean> = {
  hub: (body) => body?.status === 'ok',
  ollama: (body) => Array.isArray(body?.models),
  'open-webui': (body) => body?.status === true,
  n8n: (body) => body?.status === 'ok',
}

const eventLevel: Record<Status, Level> = { up: 'info', degraded: 'warn', down: 'error' }

const request = (url: string) => fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) })

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

function errorText(error: any): string {
  if (error?.name === 'TimeoutError') return 'timeout'
  // fetch hides the useful part (ECONNREFUSED, ENOTFOUND) in `cause`.
  return error?.cause?.code ?? error?.message ?? 'unknown error'
}

/** Models in memory, or null if Ollama would not say. Never affects the status. */
async function loadedModels(url: string): Promise<string[] | null> {
  try {
    const res = await request(`${url}/api/ps`)
    const body = (await res.json()) as { models: { name: string }[] }
    return body.models.map((model) => model.name)
  } catch {
    return null
  }
}

export async function checkService(service: Service): Promise<CheckResult> {
  const started = performance.now()
  try {
    const res = await request(service.url + service.healthPath)
    const text = await res.text()
    const latencyMs = Math.round(performance.now() - started)
    if (!res.ok) return { status: 'down', latencyMs, detail: { error: `HTTP ${res.status}` } }

    const detail: CheckResult['detail'] = {}
    if (!isExpected[service.kind](parseJson(text))) detail.reason = 'unexpected body'
    else if (latencyMs > SLOW_MS) detail.reason = 'slow'
    const status = detail.reason ? 'degraded' : 'up'

    if (service.kind === 'ollama') detail.loadedModels = await loadedModels(service.url)
    return { status, latencyMs, detail }
  } catch (error) {
    return { status: 'down', latencyMs: null, detail: { error: errorText(error) } }
  }
}

/** Stores a check, plus an event if the status changed since the previous one. */
export const recordCheck = db.transaction((service: Service, result: CheckResult, at = Date.now()) => {
  const previous = db
    .prepare('SELECT status FROM health_checks WHERE service_id = ? ORDER BY checked_at DESC, id DESC LIMIT 1')
    .get(service.id) as { status: Status } | undefined

  db.prepare(
    'INSERT INTO health_checks (service_id, checked_at, status, latency_ms, detail) VALUES (?, ?, ?, ?, ?)',
  ).run(service.id, at, result.status, result.latencyMs, JSON.stringify(result.detail))

  // A first-ever check that is up is not news; one that is not up is.
  if (result.status !== (previous?.status ?? 'up')) {
    addEvent({
      level: eventLevel[result.status],
      source: service.id,
      title: `${service.name} is ${result.status}`,
      detail: { from: previous?.status ?? null, to: result.status, latencyMs: result.latencyMs, ...result.detail },
      at,
    })
  }
})

export async function runChecks() {
  await Promise.all(getServices().map(async (service) => recordCheck(service, await checkService(service))))
  db.prepare('DELETE FROM health_checks WHERE checked_at < ?').run(Date.now() - KEEP_MS)
}

/** One round takes at most 10s (two timeouts), so rounds never overlap. */
export function startScheduler() {
  const run = () => runChecks().catch((error) => console.error('Health check round failed:', error))
  run()
  setInterval(run, CHECK_EVERY_MS)
}

export function latestHealth() {
  const rows = db
    .prepare(
      `SELECT s.id, s.name, s.kind, s.url, c.status, c.latency_ms, c.checked_at, c.detail
       FROM services s
       LEFT JOIN health_checks c ON c.id = (
         SELECT id FROM health_checks WHERE service_id = s.id ORDER BY checked_at DESC, id DESC LIMIT 1
       )
       WHERE s.enabled = 1 ORDER BY s.rowid`,
    )
    .all() as any[]
  return rows.map(({ latency_ms, checked_at, detail, ...service }) => ({
    ...service,
    latencyMs: latency_ms,
    checkedAt: checked_at && new Date(checked_at).toISOString(),
    detail: detail && JSON.parse(detail),
  }))
}

/**
 * Check counts per bucket, oldest first, ending now. Buckets without checks stay
 * in the list with zero counts so the UI can draw them as "no data".
 * `hours` must be a multiple of `bucketHours`.
 */
export function healthHistory(serviceId: string, hours: number, bucketHours: number) {
  const now = Date.now()
  const bucketMs = bucketHours * HOUR_MS
  const count = hours / bucketHours
  const rows = db
    .prepare(
      `SELECT CAST((@now - checked_at) / @bucketMs AS INTEGER) AS bucketsAgo,
              sum(status = 'up') AS up,
              sum(status = 'degraded') AS degraded,
              sum(status = 'down') AS down,
              CAST(round(avg(latency_ms)) AS INTEGER) AS avgLatencyMs
       FROM health_checks
       WHERE service_id = @serviceId AND checked_at > @since
       GROUP BY bucketsAgo`,
    )
    .all({ now, bucketMs, serviceId, since: now - hours * HOUR_MS }) as any[]
  const byBucketsAgo = new Map(rows.map(({ bucketsAgo, ...counts }) => [bucketsAgo, counts]))

  return Array.from({ length: count }, (_, i) => {
    const bucketsAgo = count - 1 - i
    return {
      start: new Date(now - (bucketsAgo + 1) * bucketMs).toISOString(),
      ...(byBucketsAgo.get(bucketsAgo) ?? { up: 0, degraded: 0, down: 0, avgLatencyMs: null }),
    }
  })
}
