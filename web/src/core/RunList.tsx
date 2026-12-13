import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'
import { duration, fullTime, timeAgo } from '@/lib/time'
import { Card, Hatch } from '@/shell/Page'
import { isActive, useRuns, type Run } from './api'
import { Problem } from './Problem'
import { RunBadge } from './status'

const LIMIT = 20

/** "Took 6 min 49 s", or "Running for 2 min 5 s" */
export function runTime(run: Run) {
  if (!run.startedAt) return 'Not started yet'
  const end = isActive(run) || !run.stoppedAt ? Date.now() : Date.parse(run.stoppedAt)
  return `${isActive(run) ? 'Running for' : 'Took'} ${duration(Math.max(0, end - Date.parse(run.startedAt)))}`
}

export function RunList() {
  const { data: runs, error } = useRuns(LIMIT)

  return (
    <Card>
      {error && <Problem title="Can’t load runs." error={error} stale={runs !== undefined} />}
      {runs === undefined ? (
        !error && <Hatch className="h-40" />
      ) : runs.length > 0 ? (
        <>
          <ul className="divide-y">
            {runs.map((run) => (
              <li key={run.id} className="relative flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 pr-8 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-48">
                  {/* The link covers the whole row. */}
                  <Link
                    to={`/automations/runs/${run.id}`}
                    className="rounded-md font-medium wrap-anywhere after:absolute after:inset-0 hover:underline"
                  >
                    {run.workflowName ?? 'Deleted workflow'}
                  </Link>
                  <p className="text-[13px] text-muted-foreground">
                    Run {run.id} · {runTime(run)}
                  </p>
                </div>
                <RunBadge status={run.status} />
                {run.startedAt && (
                  <time
                    dateTime={run.startedAt}
                    title={fullTime(run.startedAt)}
                    className="text-[13px] text-muted-foreground sm:w-24 sm:text-right"
                  >
                    {timeAgo(run.startedAt)}
                  </time>
                )}
                <ChevronRight aria-hidden="true" className="absolute top-1/2 right-0 size-5 -translate-y-1/2 text-muted-foreground" />
              </li>
            ))}
          </ul>
          {runs.length === LIMIT && (
            <p className="mt-4 text-[13px] text-muted-foreground">Showing the latest {LIMIT} runs.</p>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">No runs yet. Every workflow run shows up here.</p>
      )}
    </Card>
  )
}
