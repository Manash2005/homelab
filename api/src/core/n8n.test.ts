import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, beforeEach, test } from 'node:test'

const KEY = 'test-key'

const workflow = (id: string, name: string, extra = {}) => ({
  id,
  name,
  active: false,
  isArchived: false,
  updatedAt: '2026-12-01T10:00:00.000Z',
  nodes: [{ parameters: { secret: 'do-not-leak' } }],
  ...extra,
})
const run = (id: string, workflowId: string, status: string) => ({
  id,
  workflowId,
  status,
  mode: 'trigger',
  startedAt: '2026-12-02T10:00:00.000Z',
  stoppedAt: '2026-12-02T10:01:00.000Z',
})

// A small n8n: checks the key and honours the filters the hub relies on.
let workflows: ReturnType<typeof workflow>[] = []
let runs: ReturnType<typeof run>[] = []
const n8n = createServer((req, res) => {
  const url = new URL(req.url!, 'http://n8n')
  const send = (status: number, body: unknown) =>
    res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
  if (req.headers['x-n8n-api-key'] !== KEY) return send(401, { message: 'Unauthorized' })
  if (url.pathname === '/api/v1/workflows') return send(200, { data: workflows, nextCursor: null })
  const one = runs.find((r) => url.pathname === `/api/v1/executions/${r.id}`)
  if (one) return send(200, { ...one, workflowData: { name: 'Scraper', nodes: workflows[0].nodes.map((n) => ({ ...n, name: 'A', type: 'x.code' })) } })
  if (url.pathname !== '/api/v1/executions') return send(404, {})
  const { workflowId, status, limit = '100' } = Object.fromEntries(url.searchParams)
  const data = runs
    .filter((r) => (!workflowId || r.workflowId === workflowId) && (status ? r.status === status : r.status !== 'running'))
    .slice(0, Number(limit))
  send(200, { data, nextCursor: null })
})
await new Promise<void>((done) => n8n.listen(0, '127.0.0.1', done))
const n8nUrl = `http://127.0.0.1:${(n8n.address() as AddressInfo).port}`

Object.assign(process.env, {
  DB_PATH: ':memory:',
  OLLAMA_URL: n8nUrl,
  OPEN_WEBUI_URL: n8nUrl,
  N8N_URL: n8nUrl,
})
const { app } = await import('../app.ts')
const hub = app.listen(0, '127.0.0.1')
await new Promise((done) => hub.once('listening', done))
const api = `http://127.0.0.1:${(hub.address() as AddressInfo).port}/api/core/n8n`

after(() => {
  hub.close()
  n8n.close()
  hub.closeAllConnections()
  n8n.closeAllConnections()
})

beforeEach(() => {
  process.env.N8N_API_KEY = KEY
  process.env.N8N_URL = n8nUrl
  workflows = [workflow('w1', 'Scraper', { active: true }), workflow('w2', 'Backup')]
  // Newest first, as n8n returns them.
  runs = [run('9', 'w1', 'error'), run('8', 'w1', 'success'), run('7', 'gone', 'error')]
})

const get = async (path: string) => {
  const res = await fetch(api + path)
  const text = await res.text()
  return { status: res.status, text, body: JSON.parse(text) }
}

test('workflows come with their latest run', async () => {
  const { status, body } = await get('/workflows')
  assert.equal(status, 200)
  assert.deepEqual(body, [
    {
      id: 'w1',
      name: 'Scraper',
      active: true,
      updatedAt: '2026-12-01T10:00:00.000Z',
      lastRun: { id: '9', status: 'error', startedAt: '2026-12-02T10:00:00.000Z' },
    },
    { id: 'w2', name: 'Backup', active: false, updatedAt: '2026-12-01T10:00:00.000Z', lastRun: null },
  ])
})

test('a run that is still going counts as the latest run', async () => {
  runs = [run('12', 'w1', 'running'), run('11', 'w1', 'success')]
  assert.equal((await get('/workflows')).body[0].lastRun.status, 'running')
})

test('workflow contents never reach the browser', async () => {
  const { status, text } = await get('/workflows')
  assert.equal(status, 200)
  assert.doesNotMatch(text, /do-not-leak|nodes/)
})

test('active workflows come first, then by name; archived ones are left out', async () => {
  workflows = [
    workflow('a', 'Zed'),
    workflow('b', 'Old', { isArchived: true }),
    workflow('c', 'alpha'),
    workflow('d', 'Yak', { active: true }),
  ]
  assert.deepEqual((await get('/workflows')).body.map((w: any) => w.name), ['Yak', 'alpha', 'Zed'])
})

test('failed runs carry the workflow name, or null if it was deleted', async () => {
  const { body } = await get('/executions?status=error')
  assert.deepEqual(body, [
    {
      id: '9',
      workflowId: 'w1',
      workflowName: 'Scraper',
      status: 'error',
      startedAt: '2026-12-02T10:00:00.000Z',
      stoppedAt: '2026-12-02T10:01:00.000Z',
    },
    {
      id: '7',
      workflowId: 'gone',
      workflowName: null,
      status: 'error',
      startedAt: '2026-12-02T10:00:00.000Z',
      stoppedAt: '2026-12-02T10:01:00.000Z',
    },
  ])
  assert.equal((await get('/executions?status=error&limit=1')).body.length, 1)
})

test('runs that are still going are listed too, newest first', async () => {
  runs = [run('11', 'w1', 'success'), run('12', 'w1', 'running'), run('10', 'w2', 'running')]
  assert.deepEqual((await get('/executions')).body.map((r: any) => [r.id, r.status]), [
    ['12', 'running'], ['11', 'success'], ['10', 'running'],
  ])
  assert.equal((await get('/executions?limit=2')).body.length, 2)
})

test('one run comes as a summary; an unknown or odd id is refused', async () => {
  const { status, text, body } = await get('/executions/9')
  assert.equal(status, 200)
  assert.equal(body.workflowName, 'Scraper')
  assert.doesNotMatch(text, /do-not-leak/)
  assert.equal((await get('/executions/404')).status, 404)
  assert.equal((await get('/executions/9%2F..%2F..%2Fworkflows')).status, 400)
})

test('executions reject bad input', async () => {
  assert.equal((await get('/executions?status=nope')).status, 400)
  assert.equal((await get('/executions?limit=0')).status, 400)
})

test('a missing key is explained', async () => {
  // Docker Compose passes an unset variable as an empty string.
  process.env.N8N_API_KEY = ''
  const { status, body } = await get('/workflows')
  assert.equal(status, 503)
  assert.match(body.error, /N8N_API_KEY/)
})

test('a rejected key is explained without showing it', async () => {
  process.env.N8N_API_KEY = 'wrong-key-value'
  const { status, text, body } = await get('/workflows')
  assert.equal(status, 502)
  assert.match(body.error, /rejected/)
  assert.doesNotMatch(text, /wrong-key-value/)
})

test('an unreachable n8n is explained', async () => {
  process.env.N8N_URL = 'http://127.0.0.1:1'
  const { status, body } = await get('/executions')
  assert.equal(status, 502)
  assert.match(body.error, /not answer/)
})
