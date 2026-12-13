import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bucketStatus, niceCeiling, uptimeText } from './uptime.ts'

const bucket = (up: number, degraded = 0, down = 0) => ({ start: '', up, degraded, down, avgLatencyMs: null })

test('a bucket shows its worst status', () => {
  assert.equal(bucketStatus(bucket(60)), 'up')
  assert.equal(bucketStatus(bucket(59, 1)), 'degraded')
  assert.equal(bucketStatus(bucket(58, 1, 1)), 'down')
  assert.equal(bucketStatus(bucket(0)), 'unknown')
})

test('uptime counts degraded as reachable and ignores empty buckets', () => {
  assert.equal(uptimeText([bucket(0), bucket(8, 1, 1)]), '90% uptime')
})

test('uptime never rounds an outage up to 100%', () => {
  assert.equal(uptimeText([bucket(9999, 0, 1)]), '99.9% uptime')
  assert.equal(uptimeText([bucket(10)]), '100% uptime')
})

test('uptime without checks says so', () => {
  assert.equal(uptimeText([bucket(0)]), 'No data yet')
})

test('the chart axis ends on a clean number at or above the data', () => {
  assert.deepEqual([0, 7, 35, 50, 99, 1200].map(niceCeiling), [10, 10, 50, 50, 100, 2000])
})
