import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  buildScoreRequest, findUpdates, isIndia, jobLevel, isTechRole, listSources, parseJobs, pickNew, plainText, toRow,
} from './rules.js'

const NOW = Date.parse('2026-12-13T06:00:00Z')
const base = {
  id: 'lever:meesho:1', source: 'lever:meesho', title: 'Backend Intern', company: 'Meesho',
  location: 'Bangalore', remote: false, employment: '', entryLevel: false, link: 'https://x.in/1',
  salary: '', posted: '2026-12-10', description: 'Build APIs', detailUrl: '',
}
const job = (over) => ({ ...base, ...over })

test('roles: AI, backend, full-stack and web jobs match; other jobs do not', () => {
  for (const t of ['Backend Engineer', 'Full Stack Web Developer Intern', 'AI-Automation Engineer Intern', 'Software Engineer, New Grad', 'SDE I - Backend', 'Web Development Intern', 'Machine Learning Intern', 'Django Trainee', 'GenAI Intern', 'Frontend Developer Intern'])
    assert.equal(isTechRole(t), true, t)
  for (const t of ['Business Development Intern', 'Hotel Development Intern India', 'Sales Engineer Intern', 'Marketing & Sales Intern', 'Mechanical Engineer Trainee', 'Creative Intern', 'Talent Operations Intern', 'Retail Trainee', 'AI Conversation Evaluator', 'Software Sales Associate', 'Panel Helpdesk Trainee (Voice)', 'AI Data Specialist - Telugu', 'Entry-Level AI Data Rater - Dutch', 'Ubuntu/Linux User for AI Data Training', 'Fetch.ai Ambassador', 'AI-Driven Learning Analyst'])
    assert.equal(isTechRole(t), false, t)
})

test('level: interns and juniors are kept, senior titles never are', () => {
  assert.equal(jobLevel(job({ title: 'Software Engineer (UI) - Winter Intern' })), 'intern')
  assert.equal(jobLevel(job({ title: 'Python Developer', employment: 'Intern' })), 'intern')
  assert.equal(jobLevel(job({ title: 'Django Trainee' })), 'intern')
  for (const t of ['Software Engineer, New Grad', 'SDE I - Backend', 'SDE-1', 'Junior Java Developer', 'Software Engineer I', 'Associate Full stack Developer'])
    assert.equal(jobLevel(job({ title: t })), 'entry', t)
  assert.equal(jobLevel(job({ title: 'Python Developer', entryLevel: true })), 'entry')
  for (const t of ['Senior Backend Engineer', 'Software Engineer II', 'SDE III', 'Staff Engineer', 'Engineering Manager', 'Associate Director, Software', 'Software Engineer', 'Internal Tools Engineer', 'International Payments Engineer'])
    assert.equal(jobLevel(job({ title: t })), null, t)
  assert.equal(jobLevel(job({ title: 'Senior Developer', entryLevel: true })), null)
})

test('location: India and its cities, not lookalikes', () => {
  for (const l of ['Bengaluru, Karnataka, India', 'Remote - India', 'Gurugram', 'Pune', 'Singapore; Hyderabad']) assert.equal(isIndia(l), true, l)
  for (const l of ['Indianapolis, Indiana', 'Remote', 'Remote - US', '', 'London']) assert.equal(isIndia(l), false, l)
})

test('sources: company rows become feed addresses; bad rows are skipped', () => {
  const list = listSources([
    { board: 'Greenhouse', slug: 'groww', company: 'Groww' },
    { board: 'lever', slug: ' meesho ', company: 'Meesho' },
    { board: 'ashby', slug: 'sarvam', company: 'Sarvam' },
    { board: 'naukri', slug: 'x', company: 'X' },
    { board: 'lever', slug: '../evil', company: 'E' },
    { board: '', slug: '', company: '' },
  ])
  const boards = list.filter((s) => s.board !== 'himalayas')
  assert.deepEqual(boards.map((s) => [s.source, s.url]), [
    ['greenhouse:groww', 'https://boards-api.greenhouse.io/v1/boards/groww/jobs'],
    ['lever:meesho', 'https://api.lever.co/v0/postings/meesho?mode=json'],
    ['ashby:sarvam', 'https://api.ashbyhq.com/posting-api/job-board/sarvam'],
  ])
  const himalayas = list.filter((s) => s.board === 'himalayas')
  assert.ok(himalayas.length > 10)
  assert.ok(himalayas.every((s) => s.url.startsWith('https://himalayas.app/jobs/api/search?') && s.url.includes('country=IN')))
})

test('each board format becomes the same job shape', () => {
  const [gh] = parseJobs({ board: 'greenhouse', source: 'greenhouse:groww', slug: 'groww', company: 'Groww' }, {
    jobs: [{ id: 7, title: 'SDE 1', location: { name: 'Bengaluru' }, absolute_url: 'https://g.co/7', first_published: '2026-12-01T10:00:00-05:00', updated_at: '2026-12-09T10:00:00-05:00' }],
  })
  assert.equal(gh.id, 'greenhouse:groww:7')
  assert.equal(gh.posted, '2026-12-01')
  assert.equal(gh.detailUrl, 'https://boards-api.greenhouse.io/v1/boards/groww/jobs/7')

  const [lever] = parseJobs({ board: 'lever', source: 'lever:cred', slug: 'cred', company: 'CRED' }, [
    { id: 'ab', text: 'Backend Intern', categories: { location: 'Bangalore', commitment: 'Intern' }, workplaceType: 'remote', hostedUrl: 'https://l.co/ab', createdAt: NOW, descriptionPlain: 'Text', additionalPlain: 'More' },
  ])
  assert.deepEqual([lever.id, lever.employment, lever.remote, lever.posted, lever.description], ['lever:cred:ab', 'Intern', true, '2026-12-13', 'Text More'])

  const [ashby] = parseJobs({ board: 'ashby', source: 'ashby:sarvam', slug: 'sarvam', company: 'Sarvam' }, {
    jobs: [
      { id: 'q', title: 'AI Intern', location: 'London', secondaryLocations: [{ location: 'Bengaluru' }], employmentType: 'Intern', isRemote: false, isListed: true, jobUrl: 'https://a.co/q', publishedAt: '2026-12-02T00:00:00Z', descriptionPlain: 'D' },
      { id: 'hidden', title: 'X', isListed: false },
    ],
  })
  assert.equal(ashby.location, 'London; Bengaluru')

  const [him] = parseJobs({ board: 'himalayas', source: 'himalayas', company: '' }, {
    jobs: [{ title: 'Web Intern', companyName: 'Acme', employmentType: 'Intern', seniority: ['Entry-level'], locationRestrictions: [], minSalary: 10000, maxSalary: 20000, currency: 'INR', salaryPeriod: 'monthly', pubDate: NOW / 1000, expiryDate: NOW / 1000 + 9, description: '<p>Hi</p>', applicationLink: 'https://himalayas.app/companies/acme/jobs/web-intern?utm_source=api', guid: 'https://himalayas.app/companies/acme/jobs/web-intern' }],
  })
  assert.deepEqual([him.id, him.company, him.location, him.remote, him.entryLevel, him.salary, him.description],
    ['himalayas:acme/jobs/web-intern', 'Acme', 'Worldwide', true, true, 'INR 10000-20000 monthly', 'Hi'])
})

test('an unreadable or failed answer gives no jobs instead of crashing', () => {
  const source = { board: 'greenhouse', source: 'greenhouse:x', slug: 'x', company: 'X' }
  for (const body of [undefined, null, '<html>', {}, { jobs: 'no' }, []]) assert.deepEqual(parseJobs(source, body), [])
})

test('only new, matching jobs are picked: interns first, then newest, up to the limit', () => {
  const jobs = [
    job({ id: 'a', title: 'SDE 1', posted: '2026-12-12' }),
    job({ id: 'b', title: 'Backend Intern', posted: '2026-12-01' }),
    job({ id: 'c', title: 'AI Intern', posted: '2026-12-05' }),
    job({ id: 'd', title: 'Data Engineer Intern' }),
    job({ id: 'e', title: 'Web Intern', location: 'London' }),
    job({ id: 'f', title: 'Senior Backend Engineer' }),
    job({ id: 'b', title: 'Backend Intern', posted: '2026-12-01' }),
  ]
  const picked = pickNew(jobs, [{ id: 'd' }], NOW, 25)
  assert.deepEqual(picked.map((j) => [j.id, j.level]), [['c', 'intern'], ['b', 'intern'], ['a', 'entry']])
  assert.equal(pickNew(jobs, [], NOW, 2).length, 2)
})

test('the same job on two sites is added once, also when the first copy is already in the sheet', () => {
  const copy = job({ id: 'himalayas:1', source: 'himalayas', company: 'meesho ', title: 'Backend  intern' })
  assert.equal(pickNew([base, copy], [], NOW, 25).length, 1)
  assert.equal(pickNew([copy], [{ id: base.id, company: 'Meesho', title: 'Backend Intern' }], NOW, 25).length, 0)
})

test('Himalayas jobs older than 60 days are ignored, company boards are trusted', () => {
  const old = { posted: '2026-09-01' }
  assert.equal(pickNew([job({ ...old, source: 'himalayas' })], [], NOW, 25).length, 0)
  assert.equal(pickNew([job(old)], [], NOW, 25).length, 1)
})

test('links that are not http are dropped', () => {
  assert.equal(pickNew([job({ link: 'javascript:alert(1)' })], [], NOW, 25).length, 0)
})

test('known jobs: seen again updates the date; gone for 3 days closes', () => {
  const known = [
    { id: base.id, source: base.source, status: 'saved', last_seen: '2026-12-12' },
    { id: 'lever:meesho:2', source: base.source, status: 'new', last_seen: '2026-12-09' },
    { id: 'lever:meesho:3', source: base.source, status: 'new', last_seen: '2026-12-11' },
    { id: 'lever:meesho:4', source: base.source, status: 'applied', last_seen: '2026-11-01' },
    { id: 'lever:cred:5', source: 'lever:cred', status: 'new', last_seen: '2026-11-01' },
    { id: 'lever:meesho:6', source: base.source, status: 'closed', last_seen: '2026-11-01' },
  ]
  // lever:cred did not answer today, so nothing can be said about its jobs.
  assert.deepEqual(findUpdates([base], known, new Set([base.source]), NOW), [
    // No status: a click in the hub during the run must not be undone.
    { id: base.id, last_seen: '2026-12-13' },
    { id: 'lever:meesho:2', last_seen: '2026-12-09', status: 'closed' },
  ])
  // A closed job that is listed again is open again.
  assert.deepEqual(findUpdates([job({ id: 'lever:meesho:6' })], [known[5]], new Set([base.source]), NOW), [
    { id: 'lever:meesho:6', last_seen: '2026-12-13', status: 'new' },
  ])
})

test('descriptions lose their HTML, including escaped HTML', () => {
  assert.equal(plainText('&lt;p&gt;Build &amp;amp; ship&lt;/p&gt;&lt;ul&gt;&lt;li&gt;SQL&lt;/li&gt;&lt;/ul&gt;<style>x{}</style>'), 'Build & ship SQL')
})

const PROFILE = [
  { field: 'Looking for', value: 'Internships first' },
  { field: 'Web skills', value: 'React, Node.js, REST APIs' },
  { field: 'Data and tools', value: 'Python, SQL' },
  { field: '', value: '' },
]
const answer = (needs, years = 0) => ({ message: { content: JSON.stringify({ needs, years }) } })
const need = (skill, candidate_has = 'none') => ({ skill, candidate_has })

test('the scoring request offers only skills from the profile, and trims the description', () => {
  const body = buildScoreRequest(job({ description: 'x'.repeat(9000) }), PROFILE)
  assert.equal(body.model, 'qwen3:4b')
  assert.equal(body.think, false)
  assert.deepEqual(
    body.format.properties.needs.items.properties.candidate_has.enum,
    ['React', 'Node.js', 'REST APIs', 'Python', 'SQL', 'none'],
  )
  assert.ok(body.messages[1].content.length < 4500)
})

test('a scored job becomes a sheet row; internships, Bangalore and remote add points', () => {
  const ad = { ...base, description: 'We use Python, SQL, Kafka and Rust.' }
  const reply = answer([need('Python', 'Python'), need('SQL', 'SQL'), need('Kafka'), need('Rust')])
  assert.deepEqual(toRow({ ...ad, level: 'intern' }, reply, PROFILE, NOW), {
    id: 'lever:meesho:1', status: 'new', fit_score: 63, title: 'Backend Intern', company: 'Meesho', location: 'Bangalore',
    remote: 'no', level: 'intern', tags: 'Python, SQL, Kafka, Rust', reason: 'You have Python, SQL. Missing: Kafka, Rust.', salary: '', posted: '2026-12-10',
    link: 'https://x.in/1', source: 'lever:meesho', found: '2026-12-13', last_seen: '2026-12-13',
  })
  assert.equal(toRow({ ...ad, level: 'entry', location: 'Pune' }, reply, PROFILE, NOW).fit_score, 38)
})

test('a score never credits a skill that is missing from the profile or from the ad', () => {
  const score = (description, needs, years) =>
    toRow({ ...base, location: 'Pune', level: 'entry', description }, answer(needs, years), PROFILE, NOW)

  const claimed = score('AWS Lambda, Django and Zoho', [need('AWS Lambda', 'AWS Lambda'), need('Django', 'Django'), need('Zoho')])
  assert.equal(claimed.fit_score, 0)
  assert.equal(claimed.reason, 'Missing: AWS Lambda, Django, Zoho.')

  // The model copied React from the profile; the ad never asks for it.
  const invented = score('Java and Spring Boot', [need('React', 'React'), need('Java'), need('Spring Boot')])
  assert.equal(invented.tags, 'Java, Spring Boot')
  assert.equal(invented.fit_score, 0)

  // The model said "none", but the profile has it under the same name.
  const missed = score('NodeJS, REST API, SQL', [need('NodeJS'), need('REST API'), need('SQL')])
  assert.equal(missed.fit_score, 75)
  assert.equal(missed.reason, 'You have Node.js, REST APIs, SQL.')

  // React answers for React; it does not also answer for TypeScript.
  const doubled = score('TypeScript, React, GraphQL', [need('TypeScript', 'React'), need('React', 'React'), need('GraphQL')])
  assert.equal(doubled.fit_score, 25)
  assert.equal(doubled.reason, 'You have React. Missing: TypeScript, GraphQL.')

  // A named tool counts only under its own name; a broad term may be paired.
  const paired = score('Rust, Appium, front-end work, databases', [need('Rust', 'Python'), need('Appium', 'SQL'), need('front-end', 'React')])
  assert.equal(paired.reason, 'You have React. Missing: Rust, Appium.')

  // One matching skill is thin evidence, and years of experience cap the match.
  assert.equal(score('Python', [need('Python', 'Python')]).fit_score, 25)
  const senior = score('Python SQL React', [need('Python'), need('SQL'), need('React')], 3)
  assert.equal(senior.fit_score, 29)
  assert.match(senior.reason, /Asks for 3 years of experience\.$/)
  assert.equal(score('Join us', [need('React', 'React')]).reason, 'The ad names no clear skills.')
})

test('an unusable score gives no row, so the job is tried again next run', () => {
  for (const reply of [undefined, {}, { error: 'timeout' }, { message: { content: 'oops' } }, { message: { content: 'null' } }, { message: { content: '{"years":0}' } }])
    assert.equal(toRow({ ...base, level: 'intern' }, reply, PROFILE, NOW), null)
})
