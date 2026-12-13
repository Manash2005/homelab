import type { Bucket, Status } from './api'

/** The worst status seen in the bucket, so a short outage is never hidden. */
export function bucketStatus(bucket: Bucket): Status | 'unknown' {
  if (bucket.down > 0) return 'down'
  if (bucket.degraded > 0) return 'degraded'
  return bucket.up > 0 ? 'up' : 'unknown'
}

/** Share of checks that got an answer. Slow answers count as reachable. */
export function uptimeText(buckets: Bucket[]): string {
  let reachable = 0
  let total = 0
  for (const { up, degraded, down } of buckets) {
    reachable += up + degraded
    total += up + degraded + down
  }
  if (total === 0) return 'No data yet'
  // Round down, so any outage keeps the figure below 100%.
  return `${Math.floor((reachable * 1000) / total) / 10}% uptime`
}

/** Smallest 1, 2 or 5 times a power of ten that is at least `value` (and at least 10). */
export function niceCeiling(value: number): number {
  if (value <= 10) return 10
  const power = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 5, 10].map((step) => step * power).find((tick) => tick >= value)!
}
