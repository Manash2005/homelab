import { ArrowLeft, ArrowUpRight, CircleX } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Select } from '@/components/Select'
import { Button } from '@/components/ui/button'
import { n8nUrl } from '@/lib/links'
import { duration, fullTime, timeAgo } from '@/lib/time'
import { Card, Hatch, Page } from '@/shell/Page'
import { isActive, useRun, type RunLog, type RunRequest, type RunStep } from './api'
import { Problem } from './Problem'
import { runTime } from './RunList'
import { RunBadge, StepIcon } from './status'

const clock = new Intl.DateTimeFormat(undefined, { timeStyle: 'medium' })
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function StepRow({ step }: { step: RunStep }) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <StepIcon status={step.status} />
      <div className="min-w-0 flex-1">
        <p className="font-medium wrap-anywhere">{step.name}</p>
        <p className="text-[13px] text-muted-foreground">
          {[step.service ?? 'Inside n8n', step.runs > 1 && `ran ${step.runs} times`, step.runs > 0 && plural(step.items, 'item')]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
      {step.runs > 0 && <p className="flex-none text-[13px] text-muted-foreground">{duration(step.durationMs)}</p>}
    </li>
  )
}

function Steps({ run }: { run: RunLog }) {
  const ran = run.steps.filter((step) => step.status !== 'skipped')
  const skipped = run.steps.filter((step) => step.status === 'skipped')
  return (
    <Card title="Steps">
      {ran.length > 0 ? (
        <ol className="divide-y">
          {ran.map((step) => (
            <StepRow key={step.name} step={step} />
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">
          {isActive(run)
            ? 'n8n reports the steps when the run ends. This page updates by itself.'
            : 'n8n kept no step data for this run.'}
        </p>
      )}
      {skipped.length > 0 && (
        <details className="mt-4 border-t pt-3">
          <summary className="cursor-pointer rounded-md py-1 text-[13px] font-medium text-muted-foreground">
            {ran.length > 0 ? `${plural(skipped.length, 'step')} did not run` : `All ${plural(skipped.length, 'step')} in this pipeline`}
          </summary>
          <ul className="mt-2 divide-y">
            {skipped.map((step) => (
              <StepRow key={step.name} step={step} />
            ))}
          </ul>
        </details>
      )}
    </Card>
  )
}

function RequestRow({ request }: { request: RunRequest }) {
  return (
    <li className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
      <StepIcon status={request.ok ? 'success' : 'error'} />
      <div className="min-w-0 flex-1">
        <p className="font-medium wrap-anywhere">
          {request.service}
          {request.subject && <span className="font-normal text-muted-foreground"> · {request.subject}</span>}
        </p>
        <p className="font-mono text-[12.5px] text-muted-foreground wrap-anywhere">
          {request.method} {request.target}
        </p>
        <p className={request.ok ? 'text-[13px] text-muted-foreground' : 'text-[13px] font-medium text-danger'}>{request.result}</p>
      </div>
      <p className="flex-none text-right text-[13px] text-muted-foreground">
        <time dateTime={request.startedAt} title={fullTime(request.startedAt)}>
          {clock.format(new Date(request.startedAt))}
        </time>
        {request.durationMs !== null && <span className="block">{duration(request.durationMs)}</span>}
      </p>
    </li>
  )
}

function Requests({ requests }: { requests: RunRequest[] }) {
  const [service, setService] = useState('')
  const [result, setResult] = useState('')
  const services = [...new Set(requests.map((request) => request.service))].sort()
  const failed = requests.filter((request) => !request.ok).length
  const shown = requests.filter((request) => (!service || request.service === service) && (!result || !request.ok))

  return (
    <>
      <div className="mt-7 mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 sm:mb-4 sm:px-0">
        <div>
          <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Requests</h2>
          <p className="text-[13px] text-muted-foreground">
            {requests.length} sent, {failed} failed
          </p>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Select label="To" value={service} onChange={setService}>
            <option value="">Anywhere</option>
            {services.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
          <Select label="Result" value={result} onChange={setResult}>
            <option value="">All</option>
            <option value="failed">Failed</option>
          </Select>
        </div>
      </div>
      <Card>
        {shown.length > 0 ? (
          <ol className="divide-y">
            {shown.map((request, index) => (
              <RequestRow key={index} request={request} />
            ))}
          </ol>
        ) : (
          <p className="text-muted-foreground">
            {requests.length > 0 ? 'No requests match these filters.' : 'This run sent no requests.'}
          </p>
        )}
      </Card>
    </>
  )
}

export function RunPage() {
  const { id = '' } = useParams()
  const { data: run, error } = useRun(id)

  return (
    <>
      <Link
        to="/automations"
        className="mb-3 inline-flex items-center gap-1.5 rounded-md px-1 text-[13px] font-medium text-muted-foreground hover:text-foreground sm:px-0"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Automations
      </Link>
      <Page
        title={run ? (run.workflowName ?? 'Deleted workflow') : `Run ${id}`}
        description={run ? `Run ${id}, started ${run.mode === 'manual' ? 'by hand' : 'automatically'}` : 'Loading this run from n8n'}
        actions={
          run && (
            <Button asChild>
              <a href={n8nUrl(`/workflow/${run.workflowId}/executions/${run.id}`)} target="_blank" rel="noreferrer">
                Open in n8n <ArrowUpRight aria-hidden="true" />
              </a>
            </Button>
          )
        }
      >
        {error && <Problem title="Can’t load this run." error={error} stale={run !== undefined} />}
        {run ? (
          <>
            <Card className="mb-3 sm:mb-4">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-2 text-muted-foreground">
                <RunBadge status={run.status} />
                <span>{runTime(run)}</span>
                {run.startedAt && (
                  <time dateTime={run.startedAt} title={timeAgo(run.startedAt)}>
                    Started {fullTime(run.startedAt)}
                  </time>
                )}
              </p>
              {run.error && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-danger-soft p-3.5">
                  <CircleX aria-hidden="true" className="mt-px size-5 flex-none text-danger" strokeWidth={2} />
                  <div className="min-w-0 wrap-anywhere">
                    <p className="font-semibold">
                      {run.error.step && `${run.error.step}: `}
                      {run.error.message}
                    </p>
                    {run.error.description && <p className="mt-1">{run.error.description}</p>}
                  </div>
                </div>
              )}
            </Card>
            <Steps run={run} />
            {!isActive(run) && <Requests requests={run.requests} />}
          </>
        ) : (
          !error && <Hatch className="h-72" />
        )}
      </Page>
    </>
  )
}
