import assert from 'node:assert/strict'
import { test } from 'node:test'
import { summarizeRun } from './runs.ts'

const START = Date.parse('2026-12-13T06:00:00.000Z')
const http = (name: string, url: string, extra = {}) => ({
  name,
  type: 'n8n-nodes-base.httpRequest',
  parameters: { url, ...extra },
  credentials: { httpHeaderAuth: { id: 'c1', name: 'cred-name' } },
})
const ran = (index: number, items: object[][], over = {}) => ({
  startTime: START + index * 1000,
  executionIndex: index,
  executionTime: 500,
  executionStatus: 'success',
  source: [],
  data: { main: items },
  ...over,
})
const from = (previousNode: string, previousNodeRun = 0) => ({ source: [{ previousNode, previousNodeOutput: 0, previousNodeRun }] })

const raw = {
  id: '12',
  workflowId: 'w1',
  status: 'success',
  mode: 'manual',
  startedAt: '2026-12-13T06:00:00.000Z',
  stoppedAt: '2026-12-13T06:01:00.000Z',
  workflowData: {
    name: 'Job scraper',
    nodes: [
      { name: 'Note', type: 'n8n-nodes-base.stickyNote', parameters: {} },
      { name: 'Run now', type: 'n8n-nodes-base.manualTrigger', parameters: {} },
      { name: 'Read jobs', type: 'n8n-nodes-base.googleSheets', parameters: { operation: 'read', sheetName: { value: 'Jobs' } }, credentials: {} },
      { name: 'List feeds', type: 'n8n-nodes-base.code', parameters: { jsCode: 'do-not-leak' } },
      http('Fetch feeds', '={{ $json.url }}'),
      http('Score', 'http://host.docker.internal:11434/api/chat', { method: 'POST' }),
      http('Tell the hub', 'http://host.docker.internal:4000/api/core/events', { method: 'POST' }),
    ],
  },
  data: {
    resultData: {
      runData: {
        'Run now': [ran(0, [[{ json: {} }]])],
        'Read jobs': [ran(1, [[{ json: {} }, { json: {} }]], from('Run now'))],
        'List feeds': [
          ran(2, [[
            { json: { url: 'https://api.lever.co/v0/postings/meesho?mode=json&api_key=hunter2', company: 'Meesho' } },
            { json: { url: 'https://himalayas.app/jobs/api/search?q=python' } },
          ]], from('Read jobs')),
        ],
        'Fetch feeds': [
          ran(3, [[
            { json: { statusCode: 200, body: 'do-not-leak' }, pairedItem: { item: 0 } },
            { json: { statusCode: 503 }, pairedItem: { item: 1 } },
          ]], from('List feeds')),
        ],
        Score: [
          ran(4, [[{ json: { model: 'qwen3:4b', eval_count: 90, message: { content: 'do-not-leak' } }, pairedItem: { item: 0 } }]], from('Run now')),
          ran(5, [[{ json: { error: { message: 'timeout of 180000ms exceeded' } }, pairedItem: { item: 0 } }]], from('Run now')),
        ],
      },
    },
  },
}

test('a run becomes its steps, in order, with the ones that did not run last', () => {
  const { steps, ...run } = summarizeRun(raw)
  assert.equal(run.workflowName, 'Job scraper')
  assert.equal(run.error, null)
  assert.deepEqual(steps.map((s) => [s.name, s.service, s.status, s.runs, s.items, s.durationMs]), [
    ['Run now', null, 'success', 1, 1, 500],
    ['Read jobs', 'Google Sheets', 'success', 1, 2, 500],
    ['List feeds', null, 'success', 1, 2, 500],
    ['Fetch feeds', 'api.lever.co and 1 more', 'warn', 1, 2, 500],
    ['Score', 'Ollama', 'warn', 2, 2, 1000],
    ['Tell the hub', 'Hub', 'skipped', 0, 0, 0],
  ])
})

test('every request is listed with where it went and how it ended', () => {
  const { requests } = summarizeRun(raw)
  assert.deepEqual(requests.map((r) => [r.service, r.method, r.target, r.ok, r.result, r.durationMs]), [
    ['Google Sheets', 'read', 'Jobs', true, '2 items', 500],
    ['api.lever.co', 'GET', '/v0/postings/meesho?mode=json', true, 'HTTP 200', null],
    ['himalayas.app', 'GET', '/jobs/api/search?q=python', false, 'HTTP 503', null],
    ['Ollama', 'POST', '/api/chat', true, 'qwen3:4b, 90 tokens', 500],
    ['Ollama', 'POST', '/api/chat', false, 'timeout of 180000ms exceeded', 500],
  ])
  assert.equal(requests[1].subject, 'Meesho')
  assert.equal(requests[0].startedAt, '2026-12-13T06:00:01.000Z')
})

test('keys, code, credentials and answers stay on the server', () => {
  assert.doesNotMatch(JSON.stringify(summarizeRun(raw)), /hunter2|do-not-leak|cred-name/)
})

test('a failed run names the step and the reason', () => {
  const error = { message: 'Forbidden', description: 'The Sheets API is disabled.', node: { name: 'Read jobs', parameters: {} } }
  const failed = summarizeRun({
    ...raw,
    status: 'error',
    data: { resultData: { error, lastNodeExecuted: 'Read jobs', runData: {
      'Run now': [ran(0, [[{ json: {} }]])],
      'Read jobs': [{ ...ran(1, [], from('Run now')), data: undefined, executionStatus: 'error', error }],
    } } },
  })
  assert.deepEqual(failed.error, { step: 'Read jobs', message: 'Forbidden', description: 'The Sheets API is disabled.' })
  assert.equal(failed.steps[1].status, 'error')
  assert.deepEqual(failed.requests.map((r) => [r.ok, r.result]), [[false, 'Forbidden']])
})

test('a run without saved data still lists the pipeline', () => {
  const running = summarizeRun({ ...raw, status: 'running', stoppedAt: null, data: undefined })
  assert.equal(running.steps.length, 6)
  assert.ok(running.steps.every((s) => s.status === 'skipped'))
  assert.deepEqual(running.requests, [])
})

test('secrets in an address or an error text never reach the browser', () => {
  const bot = 'https://api.telegram.org/bot123456:AAH-secretpart/sendMessage?chat=42'
  const message = `Request to ${bot} failed, sent Authorization: Bearer abc.def, password="hunter2", id fake0example1value2for3this4test`
  const error = { message, description: `See ${bot}`, node: { name: 'Send' } }
  const log = summarizeRun({
    ...raw,
    status: 'error',
    workflowData: { name: 'Alerts', nodes: [http('Send', bot)] },
    data: { resultData: { error, runData: { Send: [{ ...ran(0, []), data: undefined, executionStatus: 'error', error }] } } },
  })
  assert.doesNotMatch(JSON.stringify(log), /AAH|chat=42|abc\.def|hunter2|fake0example/)
  assert.equal(log.requests[0].service, 'api.telegram.org')
  assert.equal(log.requests[0].target, '(address hidden)')
  assert.match(log.error!.message, /^Request to api\.telegram\.org failed/)
})

test('escaped JSON, database addresses and n8n webhooks are hidden too', () => {
  const hook = 'http://localhost:5678/webhook/private-path'
  const failing = (message: string) => {
    const error = { message, node: { name: 'Send' } }
    return summarizeRun({
      ...raw,
      status: 'error',
      workflowData: { name: 'Alerts', nodes: [http('Send', hook)] },
      data: { resultData: { error, runData: { Send: [{ ...ran(0, []), data: undefined, executionStatus: 'error', error }] } } },
    })
  }
  const log = failing('db postgres://me:fake-two@db.lan/x and redis://:fake-three@cache')
  assert.doesNotMatch(JSON.stringify(log), /fake|private-path/)
  assert.match(log.error!.message, /db\.lan and cache$/)
  assert.equal(log.requests[0].service, 'n8n')

  assert.match(failing('login me:fake@db.lan failed').error!.message, /@db\.lan failed$/)
  for (const secret of [
    String.raw`{\"password\":\"fake \\\" fake\",\"ok\":1}`,
    '"api_key": "fake, never closed',
    'Authorization: Digest username="fake", response="fake"',
    'set-cookie: [\n  "a=fake",\n  "b=fake"\n]',
    'passwd=fake fake',
  ]) {
    const { message } = failing(`Upstream said ${secret}`).error!
    assert.match(message, /^Upstream said /)
    assert.doesNotMatch(message, /fake/, secret)
  }

  const start = performance.now()
  failing('a'.repeat(1_000_000))
  assert.ok(performance.now() - start < 500)
})
