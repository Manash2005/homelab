import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { after, test } from 'node:test'

const row = (over: object) => ({
  row_number: 2, id: 'lever:meesho:1', fit_score: 63, status: 'new', title: 'Backend Intern', company: 'Meesho',
  location: 'Bangalore', remote: 'no', level: 'intern', tags: 'Python, SQL', reason: 'You have Python.', salary: '',
  posted: '2026-12-10', link: 'https://x.in/1', source: 'lever:meesho', found: '2026-12-13', last_seen: '2026-12-13', ...over,
})

let reads = 0
let answer: { status: number; body: unknown } = { status: 200, body: [] }
const n8n = createServer((req, res) => {
  reads++
  const ok = req.url === '/webhook/homelab-jobs' && req.headers['x-hub-secret'] === 'test-secret'
  res.writeHead(ok ? answer.status : 403, { 'content-type': 'application/json' }).end(JSON.stringify(ok ? answer.body : {}))
})
await new Promise<void>((done) => n8n.listen(0, '127.0.0.1', done))
const url = `http://127.0.0.1:${(n8n.address() as AddressInfo).port}`
Object.assign(process.env, { DB_PATH: ':memory:', OLLAMA_URL: url, OPEN_WEBUI_URL: url, N8N_URL: url })

const { app } = await import('../../app.ts')
const hub = app.listen(0, '127.0.0.1')
await new Promise((done) => hub.once('listening', done))
after(() => {
  for (const server of [hub, n8n]) {
    server.close()
    server.closeAllConnections()
  }
})

const get = async () => {
  const res = await fetch(`http://127.0.0.1:${(hub.address() as AddressInfo).port}/api/apps/jobs`)
  const text = await res.text()
  return { status: res.status, text, body: JSON.parse(text) }
}

// One test, in order: a good answer is cached, so the failures must come first.
test('jobs: problems are explained and not cached; good rows are cleaned, sorted and cached', async () => {
  delete process.env.JOBS_WEBHOOK_SECRET
  let reply = await get()
  assert.equal(reply.status, 503)
  assert.match(reply.body.error, /JOBS_WEBHOOK_SECRET/)

  process.env.JOBS_WEBHOOK_SECRET = 'wrong-secret'
  reply = await get()
  assert.equal(reply.status, 502)
  assert.match(reply.body.error, /rejected/)
  assert.doesNotMatch(reply.text, /wrong-secret/)

  process.env.JOBS_WEBHOOK_SECRET = 'test-secret'
  for (const [status, message] of [[404, /not active/], [500, /could not read/]] as const) {
    answer = { status, body: {} }
    assert.match((await get()).body.error, message)
  }

  answer = { status: 200, body: [
    row({}),
    row({ id: 'himalayas:a/jobs/b', fit_score: 90, remote: 'yes', source: 'himalayas', link: 'javascript:alert(1)' }),
    // What n8n sends for an empty sheet, and a half-deleted row.
    {}, row({ id: '' }),
  ] }
  const before = reads
  const [first] = await Promise.all([get(), get()])
  assert.equal(reads, before + 1)
  assert.deepEqual(first.body.jobs.map((j: any) => [j.id, j.fitScore, j.remote, j.source, j.link]), [
    ['himalayas:a/jobs/b', 90, true, 'himalayas', null],
    ['lever:meesho:1', 63, false, 'lever', 'https://x.in/1'],
  ])
  assert.deepEqual(first.body.jobs[1].tags, ['Python', 'SQL'])
  await get()
  assert.equal(reads, before + 1)
})
