import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, beforeEach, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'

// One real HTTP server plays every service. Tests change `replies` to break one.
type Reply = { status?: number; body: string; delayMs?: number }
const healthy: Record<string, Reply> = {
  '/api/core/ping': { body: '{"status":"ok"}' },
  '/api/tags': { body: '{"models":[{"name":"qwen3:4b"}]}' },
  '/api/ps': { body: '{"models":[{"name":"qwen3:8b"}]}' },
  '/health': { body: '{"status":true}' },
  '/healthz': { body: '{"status":"ok"}' },
}
let replies = { ...healthy }

const fake = createServer(async (req, res) => {
  const reply = replies[req.url!] ?? { status: 404, body: '' }
  if (reply.delayMs) await sleep(reply.delayMs, undefined, { ref: false })
  res.writeHead(reply.status ?? 200, { 'content-type': 'application/json' }).end(reply.body)
})
await new Promise<void>((done) => fake.listen(0, '127.0.0.1', done))
const fakePort = (fake.address() as AddressInfo).port
const fakeUrl = `http://127.0.0.1:${fakePort}`

// Configuration is read at import time, so set it before loading the app.
Object.assign(process.env, {
  DB_PATH: ':memory:',
  PORT: String(fakePort),
  OLLAMA_URL: fakeUrl,
  OPEN_WEBUI_URL: fakeUrl,
  N8N_URL: fakeUrl,
})
const { app } = await import('../app.ts')
const { db } = await import('./db.ts')
const { checkService, recordCheck, runChecks } = await import('./health.ts')
const { getServices, seedServices } = await import('./services.ts')

const hub = app.listen(0, '127.0.0.1')
await new Promise((done) => hub.once('listening', done))
const api = `http://127.0.0.1:${(hub.address() as AddressInfo).port}/api/core`

after(() => {
  hub.close()
  fake.close()
  hub.closeAllConnections()
  fake.closeAllConnections()
})

beforeEach(() => {
  replies = { ...healthy }
  db.exec('DELETE FROM health_checks; DELETE FROM events')
})

const service = (id: string) => getServices().find((s) => s.id === id)!
const get = async (path: string) => {
  const res = await fetch(api + path)
  return { status: res.status, body: await res.json() }
}
const post = async (body: string) => {
  const res = await fetch(`${api}/events`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body,
  })
  return { status: res.status, body: await res.json() }
}
const up = { status: 'up', latencyMs: 10, detail: {} } as const
const down = { status: 'down', latencyMs: null, detail: { error: 'timeout' } } as const
const HOUR = 3_600_000

test('all four services report up when they answer as expected', async () => {
  await runChecks()
  const { body } = await get('/health')
  assert.deepEqual(
    body.map((s: any) => [s.id, s.status]),
    [['hub', 'up'], ['ollama', 'up'], ['open-webui', 'up'], ['n8n', 'up']],
  )
  assert.equal(typeof body[0].latencyMs, 'number')
  assert.ok(Math.abs(Date.now() - Date.parse(body[0].checkedAt)) < 5000)
})

test('a service with no checks yet has a null status', async () => {
  const { body } = await get('/health')
  assert.equal(body[0].status, null)
  assert.equal(body[0].checkedAt, null)
})

test('Ollama records the loaded model', async () => {
  assert.deepEqual((await checkService(service('ollama'))).detail, { loadedModels: ['qwen3:8b'] })
})

test('Ollama stays up when only the loaded-model lookup fails', async () => {
  replies['/api/ps'] = { status: 500, body: '' }
  const result = await checkService(service('ollama'))
  assert.equal(result.status, 'up')
  assert.deepEqual(result.detail, { loadedModels: null })
})

test('an unexpected body is degraded', async () => {
  replies['/healthz'] = { body: '{"status":"starting"}' }
  assert.equal((await checkService(service('n8n'))).status, 'degraded')
})

test('a body that is not JSON is degraded', async () => {
  replies['/health'] = { body: '<html>' }
  assert.equal((await checkService(service('open-webui'))).status, 'degraded')
})

test('an HTTP error is down', async () => {
  replies['/healthz'] = { status: 503, body: '' }
  const result = await checkService(service('n8n'))
  assert.equal(result.status, 'down')
  assert.deepEqual(result.detail, { error: 'HTTP 503' })
})

test('a refused connection is down', async () => {
  const result = await checkService({ ...service('n8n'), url: 'http://127.0.0.1:1' })
  assert.equal(result.status, 'down')
  assert.equal(result.latencyMs, null)
})

test('a correct answer slower than 2s is degraded', async () => {
  replies['/healthz'] = { ...healthy['/healthz'], delayMs: 2200 }
  assert.equal((await checkService(service('n8n'))).status, 'degraded')
})

test('no answer within 5s is down', async () => {
  replies['/healthz'] = { ...healthy['/healthz'], delayMs: 8000 }
  const result = await checkService(service('n8n'))
  assert.equal(result.status, 'down')
  assert.deepEqual(result.detail, { error: 'timeout' })
})

test('events are written on transitions only', async () => {
  for (const result of [up, up, down, down, up, up]) recordCheck(service('n8n'), result)
  const { body } = await get('/events')
  assert.deepEqual(
    body.map((e: any) => [e.source, e.level, e.title, e.detail.from, e.detail.to]),
    [
      ['n8n', 'info', 'n8n is up', 'down', 'up'],
      ['n8n', 'error', 'n8n is down', 'up', 'down'],
    ],
  )
})

test('a service that is down on its very first check gets an event', async () => {
  recordCheck(service('n8n'), down)
  const { body } = await get('/events')
  assert.equal(body.length, 1)
  assert.equal(body[0].detail.from, null)
})

test('checks older than 7 days are pruned', async () => {
  recordCheck(service('n8n'), up, Date.now() - 7 * 24 * HOUR - 1000)
  recordCheck(service('n8n'), up, Date.now() - 6 * 24 * HOUR)
  await runChecks()
  const { n } = db.prepare("SELECT count(*) n FROM health_checks WHERE service_id = 'n8n'").get() as { n: number }
  assert.equal(n, 2)
})

test('history counts each hour and keeps empty hours', async () => {
  const now = Date.now()
  recordCheck(service('n8n'), up, now - 2.5 * HOUR)
  recordCheck(service('n8n'), { ...up, latencyMs: 30 }, now - 2.4 * HOUR)
  recordCheck(service('n8n'), down, now - 0.5 * HOUR)
  recordCheck(service('n8n'), up, now - 5 * HOUR)

  const { body } = await get('/health/history?service=n8n&hours=3')
  assert.equal(body.length, 1)
  assert.equal(body[0].service, 'n8n')
  assert.deepEqual(
    body[0].buckets.map(({ start, ...counts }: any) => counts),
    [
      { up: 2, degraded: 0, down: 0, avgLatencyMs: 20 },
      { up: 0, degraded: 0, down: 0, avgLatencyMs: null },
      { up: 0, degraded: 0, down: 1, avgLatencyMs: null },
    ],
  )
})

test('history can use buckets wider than an hour', async () => {
  const now = Date.now()
  recordCheck(service('n8n'), up, now - 11 * HOUR)
  recordCheck(service('n8n'), { ...up, latencyMs: 40 }, now - 7 * HOUR)
  recordCheck(service('n8n'), down, now - 1 * HOUR)

  const { body } = await get('/health/history?service=n8n&hours=12&bucketHours=6')
  assert.deepEqual(
    body[0].buckets.map(({ start, ...counts }: any) => counts),
    [
      { up: 2, degraded: 0, down: 0, avgLatencyMs: 25 },
      { up: 0, degraded: 0, down: 1, avgLatencyMs: null },
    ],
  )
  const [first, second] = body[0].buckets
  assert.equal(Date.parse(second.start) - Date.parse(first.start), 6 * HOUR)
  assert.equal((await get('/health/history?hours=24&bucketHours=7')).status, 400)
})

test('history covers every service and 24 hours by default', async () => {
  const { body } = await get('/health/history')
  assert.deepEqual(body.map((s: any) => [s.service, s.buckets.length]), [
    ['hub', 24], ['ollama', 24], ['open-webui', 24], ['n8n', 24],
  ])
})

test('history rejects bad input', async () => {
  for (const hours of ['abc', '0', '169', '1.5']) {
    assert.equal((await get(`/health/history?hours=${hours}`)).status, 400, hours)
  }
  assert.equal((await get('/health/history?service=nope')).status, 404)
})

test('a posted event shows in the feed, newest first', async () => {
  await post('{"source":"n8n","title":"first"}')
  const created = await post('{"level":"error","source":"jobs","title":"Scraper failed","detail":{"code":1}}')
  assert.equal(created.status, 201)
  const { body } = await get('/events')
  assert.deepEqual(body.map((e: any) => [e.level, e.source, e.title, e.detail]), [
    ['error', 'jobs', 'Scraper failed', { code: 1 }],
    ['info', 'n8n', 'first', null],
  ])
  assert.deepEqual(created.body, body[0])
})

test('events filter by level, source and limit', async () => {
  await post('{"level":"info","source":"n8n","title":"a"}')
  await post('{"level":"error","source":"n8n","title":"b"}')
  await post('{"level":"error","source":"jobs","title":"c"}')
  const titles = async (query: string) => (await get(`/events${query}`)).body.map((e: any) => e.title)
  assert.deepEqual(await titles('?level=error'), ['c', 'b'])
  assert.deepEqual(await titles('?source=n8n'), ['b', 'a'])
  assert.deepEqual(await titles('?level=error&source=n8n'), ['b'])
  assert.deepEqual(await titles('?limit=1'), ['c'])
  assert.equal((await get('/events?level=fatal')).status, 400)
  assert.equal((await get('/events?limit=0')).status, 400)
})

test('invalid posted events are rejected and not stored', async () => {
  const bad = [
    '{}',
    '[]',
    '{not json',
    '{"source":"n8n"}',
    '{"source":"n8n","title":"  "}',
    '{"source":"Bad Source!","title":"x"}',
    '{"source":"n8n","title":"x","level":"fatal"}',
    '{"source":"n8n","title":"x","detail":"text"}',
    JSON.stringify({ source: 'n8n', title: 'x'.repeat(201) }),
  ]
  for (const body of bad) {
    const res = await post(body)
    assert.equal(res.status, 400, body.slice(0, 60))
    assert.equal(typeof res.body.error, 'string')
  }
  assert.deepEqual((await get('/events')).body, [])
})

test('a changed service URL in the environment replaces the stored one', () => {
  process.env.N8N_URL = 'http://elsewhere:5678/'
  seedServices()
  assert.equal(service('n8n').url, 'http://elsewhere:5678')
  process.env.N8N_URL = fakeUrl
  seedServices()
})

test('a missing service URL stops startup with a clear message', () => {
  delete process.env.N8N_URL
  assert.throws(() => seedServices(), /N8N_URL/)
  process.env.N8N_URL = fakeUrl
})
