import assert from 'node:assert/strict'
import { test } from 'node:test'
import { filterJobs, noFilter, type Job } from './filter.ts'

const job = (id: string, over: Partial<Job> = {}): Job => ({
  id, fitScore: 50, status: 'new', title: 'Backend Intern', company: 'Meesho', location: 'Bangalore', remote: false,
  level: 'intern', tags: ['Python'], reason: '', salary: '', posted: '2026-12-10', link: null, source: 'lever', ...over,
})
const jobs = [
  job('a'),
  job('b', { status: 'applied', source: 'himalayas', remote: true, tags: ['React'] }),
  job('c', { status: 'hidden' }),
  job('d', { status: 'closed', level: 'entry' }),
]
const ids = (over: object) => filterJobs(jobs, { ...noFilter, ...over }).map((j) => j.id).join('')

test('hidden and closed jobs show only when asked for', () => {
  assert.equal(ids({}), 'ab')
  assert.equal(ids({ status: 'closed' }), 'd')
  assert.equal(ids({ status: 'new' }), 'a')
})

test('level, source and text narrow the list; every word must match', () => {
  assert.equal(ids({ level: 'entry' }), '')
  assert.equal(ids({ source: 'himalayas' }), 'b')
  assert.equal(ids({ source: 'company' }), 'a')
  assert.equal(ids({ text: ' remote REACT ' }), 'b')
  assert.equal(ids({ text: 'python remote' }), '')
})
