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
const writes: unknown[] = []
const n8n = createServer(async (req, res) => {
  if (req.method === 'POST') writes.push(JSON.parse(Buffer.concat(await req.toArray()).toString()))
  else reads++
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

test('a status change goes to the sheet and into the cached list; bad ones go nowhere', async () => {
  const base = `http://127.0.0.1:${(hub.address() as AddressInfo).port}/api/apps/jobs`
  const change = (body: string, type = 'application/json') =>
    fetch(`${base}/status`, { method: 'POST', headers: { 'content-type': type }, body })
  const id = 'lever:meesho:1'
  const before = reads

  assert.equal((await change(JSON.stringify({ id, status: 'applied' }))).status, 200)
  assert.deepEqual(writes, [{ id, status: 'applied' }])
  assert.equal((await get()).body.jobs.find((j: any) => j.id === id).status, 'applied')
  assert.equal(reads, before)

  for (const body of [{ id, status: 'closed' }, { id, status: '=1+1' }, { id: 7, status: 'new' }, {}]) {
    assert.equal((await change(JSON.stringify(body))).status, 400)
  }
  assert.equal((await change(JSON.stringify({ id: 'lever:gone:9', status: 'saved' }))).status, 404)
  // Another website can send a form or plain text here, but not JSON.
  assert.equal((await change(JSON.stringify({ id, status: 'hidden' }), 'text/plain')).status, 400)
  assert.equal(writes.length, 1)

  // If n8n fails, the list must not pretend it worked.
  answer = { status: 500, body: {} }
  assert.equal((await change(JSON.stringify({ id, status: 'hidden' }))).status, 502)
  assert.equal((await get()).body.jobs.find((j: any) => j.id === id).status, 'applied')
})
