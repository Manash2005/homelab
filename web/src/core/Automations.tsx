import { ArrowUpRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { n8nUrl } from '@/lib/links'
import { fullTime, timeAgo } from '@/lib/time'
import { Card, Hatch, Page } from '@/shell/Page'
import { useWorkflows, type Workflow } from './api'
import { Problem } from './Problem'
import { RunList } from './RunList'
import { ActiveBadge, RunBadge } from './status'

function WorkflowRow({ workflow }: { workflow: Workflow }) {
  const { id, name, active, updatedAt, lastRun } = workflow
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0 flex-1 basis-60">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <h2 className="font-medium wrap-anywhere">{name}</h2>
          <ActiveBadge active={active} />
        </div>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Updated <time dateTime={updatedAt} title={fullTime(updatedAt)}>{timeAgo(updatedAt)}</time>
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
          <RunBadge status={lastRun?.status ?? null} />
          {lastRun?.startedAt && (
            <time dateTime={lastRun.startedAt} title={fullTime(lastRun.startedAt)}>
              {timeAgo(lastRun.startedAt)}
            </time>
          )}
        </p>
        <Button asChild variant="secondary" className="hover:bg-accent">
          <a href={n8nUrl(`/workflow/${id}`)} target="_blank" rel="noreferrer">
            Open in n8n
            <span className="sr-only">: {name}</span>
            <ArrowUpRight aria-hidden="true" />
          </a>
        </Button>
      </div>
    </li>
  )
}

export function Automations() {
  const { data: workflows, error } = useWorkflows()

  return (
    <Page
      title="Automations"
      description="Your n8n workflows, and a log of every run."
      actions={
        <Button asChild>
          <a href={n8nUrl()} target="_blank" rel="noreferrer">
            Open n8n <ArrowUpRight aria-hidden="true" />
          </a>
        </Button>
      }
    >
      <Card>
        {error && <Problem title="Can’t load workflows." error={error} stale={workflows !== undefined} />}
        {workflows === undefined ? (
          !error && <Hatch className="h-40" />
        ) : workflows.length > 0 ? (
          <ul className="divide-y">
            {workflows.map((workflow) => (
              <WorkflowRow key={workflow.id} workflow={workflow} />
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No workflows yet. Create one in n8n and it appears here.</p>
        )}
      </Card>

      <h2 className="mt-7 mb-3 px-1 text-[22px] font-semibold tracking-[-0.03em] sm:mb-4 sm:px-0">Recent runs</h2>
      <RunList />
    </Page>
  )
}
