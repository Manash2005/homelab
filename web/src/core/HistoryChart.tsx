import { useState, type KeyboardEvent } from 'react'
import { timeSpan } from '@/lib/time'
import { cn } from '@/lib/utils'
import type { Bucket } from './api'
import { statusLook } from './status'
import { bucketStatus, niceCeiling, uptimeText } from './uptime'

// Height repeats what colour says, for anyone who cannot tell the colours apart.
const barLook = {
  up: 'h-full bg-brand-600',
  degraded: 'h-2/3 bg-warn',
  down: 'h-1/3 bg-danger',
  unknown: 'h-full bg-hatch opacity-50',
}

function bucketText(bucket: Bucket, withLatency: boolean) {
  const total = bucket.up + bucket.degraded + bucket.down
  if (total === 0) return 'No data'
  const parts = [statusLook[bucketStatus(bucket)].label]
  if (bucket.down) parts.push(`${bucket.down} of ${total} checks failed`)
  else if (bucket.degraded) parts.push(`${bucket.degraded} of ${total} checks`)
  // Overview cards are narrow: there, speed is only shown when nothing is wrong.
  if (bucket.avgLatencyMs !== null && (withLatency || parts.length === 1)) parts.push(`${bucket.avgLatencyMs} ms`)
  return parts.join(' · ')
}

/**
 * One column per time bucket: a status bar, plus response time above it when
 * `latency` is set. Hover, tap, or focus and use the arrow keys to read a column.
 */
export function HistoryChart({
  label,
  buckets,
  bucketHours,
  latency = false,
}: {
  /** Accessible name, e.g. "n8n history". */
  label: string
  buckets: Bucket[]
  bucketHours: number
  latency?: boolean
}) {
  const [active, setActive] = useState<number | null>(null)
  const current = active === null ? undefined : buckets[active]
  const hours = buckets.length * bucketHours
  const ceiling = niceCeiling(Math.max(...buckets.map((b) => b.avgLatencyMs ?? 0)))

  function onKeyDown(event: KeyboardEvent) {
    const last = buckets.length - 1
    const from = active ?? last + 1
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setActive(Math.min(last, Math.max(0, next)))
  }

  return (
    <div>
      <p aria-live="polite" className="min-h-[1.45em] text-[13px] text-muted-foreground">
        {current ? (
          <>
            <span className="font-semibold text-foreground">{bucketText(current, latency)}</span>
            <br className={latency ? 'sm:hidden' : ''} />{' '}
            {timeSpan(current.start, bucketHours, hours > 24)}
          </>
        ) : (
          <>
            <span className="font-semibold text-foreground">{uptimeText(buckets)}</span>
            {!latency && <br />} {hours > 24 ? `last ${hours / 24} days` : `last ${hours} hours`}
          </>
        )}
      </p>

      {latency && <p className="mt-4 mb-2 text-[13px] font-medium">Average response time, ms</p>}
      <div
        role="group"
        tabIndex={0}
        aria-label={`${label}. Use the left and right arrow keys to read each bar.`}
        onKeyDown={onKeyDown}
        onBlur={() => setActive(null)}
        // Touch fires "leave" when the finger lifts; keep the reading on screen then.
        onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
        className={cn('relative mt-2 rounded-md', latency && 'pl-11')}
      >
        {latency && (
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-40 text-xs text-muted-foreground">
            {[1, 0.5, 0].map((share) => (
              <div key={share} className="absolute inset-x-0 flex -translate-y-1/2 items-center gap-2" style={{ top: `${(1 - share) * 100}%` }}>
                <span className="w-9 text-right leading-none">{(ceiling * share).toLocaleString()}</span>
                <span className="h-px flex-1 bg-border" />
              </div>
            ))}
          </div>
        )}
        <div className="relative flex">
          {buckets.map((bucket, i) => (
            // The column is the hover target, so it is larger than the bar it holds.
            <div
              key={i}
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
              className={cn(
                'flex min-w-0 flex-1 flex-col items-center rounded-sm px-px',
                active !== null && active !== i && 'opacity-45',
              )}
            >
              {latency && (
                <div className="mb-5 flex h-40 w-full items-end justify-center">
                  {bucket.avgLatencyMs !== null && (
                    <div
                      className="min-h-[3px] w-full max-w-6 rounded-t bg-brand-600"
                      style={{ height: `${(bucket.avgLatencyMs / ceiling) * 100}%` }}
                    />
                  )}
                </div>
              )}
              <div className={cn('flex w-full items-end justify-center', latency ? 'h-7' : 'h-9')}>
                <div className={cn('w-full rounded-[3px]', latency && 'max-w-6', barLook[bucketStatus(bucket)])} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className={cn('mt-1.5 flex justify-between text-xs text-muted-foreground', latency && 'pl-11')}>
        <span>{hours > 24 ? `${hours / 24} days ago` : `${hours}h ago`}</span>
        <span>Now</span>
      </div>
    </div>
  )
}

export function StatusLegend() {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-[13px] text-muted-foreground">
      {(['up', 'degraded', 'down', 'unknown'] as const).map((status) => (
        <li key={status} className="flex items-center gap-2">
          <span aria-hidden="true" className="flex h-4 w-3 items-end">
            <span className={cn('w-full rounded-[2px]', barLook[status])} />
          </span>
          {statusLook[status].label}
        </li>
      ))}
    </ul>
  )
}

export function HistoryTable({ buckets, bucketHours }: { buckets: Bucket[]; bucketHours: number }) {
  const showDay = buckets.length * bucketHours > 24
  return (
    <details className="mt-4">
      <summary className="w-fit cursor-pointer rounded-md text-[13px] font-medium">Show as table</summary>
      <div className="mt-3 max-h-72 overflow-auto">
        <table className="w-full text-left text-[13px] whitespace-nowrap [&_td]:py-1.5 [&_td]:pr-4 [&_th]:pr-4 [&_th]:pb-2 [&_th]:font-medium [&_th]:text-muted-foreground [&_tr]:border-b">
          <thead>
            <tr>
              <th>Time</th>
              <th>Status</th>
              <th>Up</th>
              <th>Degraded</th>
              <th>Down</th>
              <th>Average ms</th>
            </tr>
          </thead>
          <tbody>
            {buckets.toReversed().map((bucket) => (
              <tr key={bucket.start}>
                <td>{timeSpan(bucket.start, bucketHours, showDay)}</td>
                <td>{statusLook[bucketStatus(bucket)].label}</td>
                <td>{bucket.up}</td>
                <td>{bucket.degraded}</td>
                <td>{bucket.down}</td>
                <td>{bucket.avgLatencyMs ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
