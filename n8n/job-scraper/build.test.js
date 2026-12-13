import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pick } from './build.mjs'

// n8n's Code nodes get only part of rules.js. Run those parts on their own, so a
// helper left out shows up here and not as an empty result in n8n.
const load = (...names) => new Function(`${pick(names)}\nreturn { ${names.join(', ')} }`)()

test('the trimmed code for each Code node works by itself', () => {
  const { listSources } = load('listSources')
  const [source] = listSources([{ board: 'greenhouse', slug: 'groww', company: 'Groww' }])
  assert.equal(source.source, 'greenhouse:groww')

  const { parseJobs, findUpdates, pickNew } = load('parseJobs', 'findUpdates', 'pickNew')
  const now = Date.parse('2026-12-13')
  const jobs = parseJobs(source, { jobs: [{ id: 7, title: 'Backend Intern', location: { name: 'Pune' }, absolute_url: 'https://g.co/7', updated_at: '2026-12-09' }] })
  const [job] = pickNew(jobs, [], now, 25)
  assert.equal(job.level, 'intern')
  assert.equal(findUpdates(jobs, [{ id: job.id, status: 'new', last_seen: '2026-12-01' }], new Set(), now).length, 1)

  const { plainText, buildScoreRequest } = load('plainText', 'buildScoreRequest')
  assert.match(buildScoreRequest({ ...job, description: plainText('<p>SQL</p>') }, []).messages[1].content, /SQL/)

  const { toRow } = load('toRow')
  assert.equal(toRow({ ...job, description: 'SQL' }, { message: { content: '{"needs":[{"skill":"SQL","candidate_has":"none"}],"years":0}' } }, [{ field: 'Skills', value: 'SQL' }], now).fit_score, 40)
})
