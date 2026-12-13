import { ArrowUpRight } from 'lucide-react'
import { n8nUrl } from '@/lib/links'
import { fullTime, timeAgo } from '@/lib/time'
import { Card, Hatch } from '@/shell/Page'
import { useFailedRuns } from './api'
import { Problem } from './Problem'
import { LevelIcon } from './status'

const LIMIT = 10

export function FailedRuns() {
  const { data: runs, error } = useFailedRuns(LIMIT)

  return (
    <Card>
      {error && <Problem title="Can’t load n8n runs." error={error} stale={runs !== undefined} />}
      {runs === undefined ? (
        !error && <Hatch className="h-20" />
      ) : runs.length > 0 ? (
        <>
          <ul className="divide-y">
            {runs.map((run) => (
              <li key={run.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <LevelIcon level="error" />
                <div className="min-w-0 flex-1">
                  {run.workflowName === null ? (
                    <p className="font-medium">Deleted workflow</p>
                  ) : (
                    <a
                      href={n8nUrl(`/workflow/${run.workflowId}/executions/${run.id}`)}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-md font-medium wrap-anywhere hover:underline"
                    >
                      {run.workflowName}
                      <ArrowUpRight aria-hidden="true" className="ml-1 inline size-4 align-[-3px]" />
                    </a>
                  )}
                  <p className="text-[13px] text-muted-foreground">Run {run.id}</p>
                </div>
                {run.startedAt && (
                  <time
                    dateTime={run.startedAt}
                    title={fullTime(run.startedAt)}
                    className="flex-none pt-0.5 text-[13px] text-muted-foreground"
                  >
                    {timeAgo(run.startedAt)}
                  </time>
                )}
              </li>
            ))}
          </ul>
          {runs.length === LIMIT && (
            <p className="mt-4 text-[13px] text-muted-foreground">Showing the latest {LIMIT} failed runs.</p>
          )}
        </>
      ) : (
        <p className="text-muted-foreground">No failed runs. Failures in any workflow show up here.</p>
      )}
    </Card>
  )
}
