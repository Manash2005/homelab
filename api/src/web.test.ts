import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, test } from 'node:test'

// A stand-in for web/dist, so this does not depend on a build having run.
const webDir = mkdtempSync(join(tmpdir(), 'hub-web-'))
mkdirSync(join(webDir, 'assets'))
writeFileSync(join(webDir, 'index.html'), '<title>Home Lab</title>')
writeFileSync(join(webDir, 'assets', 'app.js'), 'console.log(1)')

Object.assign(process.env, {
  DB_PATH: ':memory:',
  WEB_DIR: webDir,
  OLLAMA_URL: 'http://127.0.0.1:1',
  OPEN_WEBUI_URL: 'http://127.0.0.1:1',
  N8N_URL: 'http://127.0.0.1:1',
})
const { app } = await import('./app.ts')
const server = app.listen(0, '127.0.0.1')
await new Promise((done) => server.once('listening', done))
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

after(() => {
  server.close()
  server.closeAllConnections()
  rmSync(webDir, { recursive: true })
})

test('the web app is served at the root', async () => {
  const res = await fetch(url)
  assert.equal(res.status, 200)
  assert.match(await res.text(), /Home Lab/)
})

test('a page address opened directly gets the web app', async () => {
  const res = await fetch(`${url}/health?service=n8n`)
  assert.equal(res.status, 200)
  assert.match(await res.text(), /Home Lab/)
})

test('assets are served with their own type', async () => {
  const res = await fetch(`${url}/assets/app.js`)
  assert.match(res.headers.get('content-type')!, /javascript/)
})

// After an update, an open tab may ask for a file that is gone. It must see a
// failure, not a page of HTML where it expected a script.
test('a missing asset is a 404, not the web app', async () => {
  assert.equal((await fetch(`${url}/assets/old.js`)).status, 404)
})

test('an unknown API path is still a JSON 404', async () => {
  const res = await fetch(`${url}/api/nope`)
  assert.equal(res.status, 404)
  assert.deepEqual(await res.json(), { error: 'Not found' })
})
