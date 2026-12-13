import { useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ChevronRight, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Select } from '@/components/Select'
import { Button } from '@/components/ui/button'
import { getJson, useRuns } from '@/core/api'
import { Problem } from '@/core/Problem'
import { RunBadge } from '@/core/status'
import { fullTime, timeAgo } from '@/lib/time'
import { Card, Hatch, Page } from '@/shell/Page'
import { filterJobs, noFilter, type Filter, type Job } from './filter'

const SHEET = 'https://docs.google.com/spreadsheets/d/1nJU7kT7FbfeFxpr7ajWosFlp3CiTVRWOBnyqlRvG6gg/edit'
const LEVELS: Record<string, string> = { intern: 'Internship', entry: 'Entry level' }
const STATUSES: Record<string, string> = { new: 'New', saved: 'Saved', applied: 'Applied', hidden: 'Hidden', closed: 'Closed' }

/** How the scraper itself is doing, with a way into its log. */
function LastRun() {
  const { data: runs } = useRuns(20)
  const run = runs?.find((r) => r.workflowName === 'Job scraper')
  if (!run) return null
  return (
    <Link
      to={`/automations/runs/${run.id}`}
      className="mb-3 flex min-h-11 w-fit flex-wrap items-center gap-x-3 gap-y-1 rounded-[22px] bg-card py-2 pr-3 pl-4 text-[13px] text-muted-foreground shadow-card hover:text-foreground sm:mb-4"
    >
      Scraper’s last run <RunBadge status={run.status} />
      {run.startedAt && <time dateTime={run.startedAt} title={fullTime(run.startedAt)}>{timeAgo(run.startedAt)}</time>}
      <ChevronRight aria-hidden="true" className="size-4" />
    </Link>
  )
}

function JobRow({ job }: { job: Job }) {
  const facts = [job.company, job.location, job.remote && 'Remote', LEVELS[job.level], job.salary, job.posted && `Posted ${timeAgo(job.posted)}`]
  return (
    <li className="flex items-start gap-3.5 py-4 first:pt-0 last:pb-0 sm:gap-4">
      <p className="grid size-12 flex-none place-items-center rounded-full bg-brand-soft text-[17px] font-semibold">
        <span className="sr-only">Fit score </span>
        {job.fitScore}
      </p>
      <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="font-medium wrap-anywhere">
            {job.title}
            {job.status !== 'new' && (
              <span className="ml-2 inline-block rounded-full bg-muted px-2.5 py-0.5 text-[13px]">{STATUSES[job.status] ?? job.status}</span>
            )}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground wrap-anywhere">{facts.filter(Boolean).join(' · ')}</p>
          {job.reason && <p className="mt-1.5 text-sm wrap-anywhere">{job.reason}</p>}
        </div>
        {job.link ? (
          <Button asChild variant="secondary" className="hover:bg-accent">
            <a href={job.link} target="_blank" rel="noreferrer">
              {job.source === 'himalayas' ? 'Apply on Himalayas' : 'Apply'}
              <span className="sr-only">: {job.title} at {job.company}</span>
              <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
        ) : (
          <p className="text-[13px] text-muted-foreground">No link</p>
        )}
      </div>
    </li>
  )
}

export default function Jobs() {
  const [filter, setFilter] = useState<Filter>(noFilter)
  const set = (key: keyof Filter) => (value: string) => setFilter((old) => ({ ...old, [key]: value }))
  const { data, error } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => getJson<{ jobs: Job[]; readAt: string }>('/jobs', '/api/apps'),
    // The hub reads the sheet again at most every five minutes.
    refetchInterval: 5 * 60_000,
  })
  const shown = data && filterJobs(data.jobs, filter)

  return (
    <Page
      title="Jobs"
      description="Internships and entry-level jobs, best fit first."
      actions={
        <Button asChild>
          <a href={SHEET} target="_blank" rel="noreferrer">
            Open sheet <ArrowUpRight aria-hidden="true" />
          </a>
        </Button>
      }
    >
      <LastRun />
      {error && <Problem title="Can’t load jobs." error={error} stale={data !== undefined} />}

      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2.5 sm:mb-4">
        <label className="relative min-w-0 flex-1 basis-56">
          <span className="sr-only">Search jobs</span>
          <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={filter.text}
            onChange={(event) => set('text')(event.target.value)}
            placeholder="Title, company or skill"
            className="h-11 w-full rounded-full border bg-card pr-4 pl-10 text-base placeholder:text-muted-foreground sm:text-sm"
          />
        </label>
        <Select label="Level" value={filter.level} onChange={set('level')}>
          <option value="">All</option>
          {Object.entries(LEVELS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select>
        <Select label="Source" value={filter.source} onChange={set('source')}>
          <option value="">All</option>
          <option value="himalayas">Himalayas</option>
          <option value="company">Company sites</option>
        </Select>
        <Select label="Status" value={filter.status} onChange={set('status')}>
          <option value="">Open</option>
          {Object.entries(STATUSES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </Select>
      </div>

      <Card>
        {!data || !shown ? (
          <Hatch className="h-72" />
        ) : shown.length > 0 ? (
          <ul className="divide-y">
            {shown.map((job) => <JobRow key={job.id} job={job} />)}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            {data.jobs.length > 0 ? 'No jobs match these filters.' : 'No jobs yet. They appear after the scraper’s first run.'}
          </p>
        )}
      </Card>

      {data && shown && (
        <p className="mt-4 px-1 text-[13px] text-muted-foreground sm:px-0">
          {shown.length} of {data.jobs.length} jobs, read from the sheet {timeAgo(data.readAt)}. Some listings come from{' '}
          <a href="https://himalayas.app" target="_blank" rel="noreferrer" className="rounded-sm underline">Himalayas</a>.
        </p>
      )}
    </Page>
  )
}
