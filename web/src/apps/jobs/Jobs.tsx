import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Bookmark, Check, ChevronRight, EyeOff, Search, type LucideIcon } from 'lucide-react'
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

type JobList = { jobs: Job[]; readAt: string }
type Change = { id: string; status: string }

// Pressing an active button again takes the job back to New.
const ACTIONS: { status: string; icon: LucideIcon; label: string; pressed: string }[] = [
  { status: 'saved', icon: Bookmark, label: 'Save', pressed: 'Saved' },
  { status: 'applied', icon: Check, label: 'Applied', pressed: 'Applied' },
  { status: 'hidden', icon: EyeOff, label: 'Hide', pressed: 'Hidden' },
]

/** Shows the new status at once, and puts the old one back if the sheet could not be changed. */
function useChangeStatus() {
  const client = useQueryClient()
  const show = ({ id, status }: Change) =>
    client.setQueryData<JobList>(['jobs'], (old) =>
      old && { ...old, jobs: old.jobs.map((job) => (job.id === id ? { ...job, status } : job)) })

  return useMutation({
    // One at a time, in the order they were pressed.
    scope: { id: 'job-status' },
    networkMode: 'always',
    mutationFn: (change: Change) =>
      getJson<Change>('/jobs/status', '/api/apps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
      }),
    onMutate: async (change) => {
      // A list that was already loading would bring the old status back.
      await client.cancelQueries({ queryKey: ['jobs'] })
      const before = client.getQueryData<JobList>(['jobs'])?.jobs.find((job) => job.id === change.id)?.status
      show(change)
      return { before }
    },
    onError: (_error, { id }, context) => {
      if (context?.before) show({ id, status: context.before })
    },
  })
}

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

function JobRow({ job, onChange }: { job: Job; onChange: (change: Change) => void }) {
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
            {job.status === 'closed' && (
              <span className="ml-2 inline-block rounded-full bg-muted px-2.5 py-0.5 text-[13px]">Closed</span>
            )}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground wrap-anywhere">{facts.filter(Boolean).join(' · ')}</p>
          {job.reason && <p className="mt-1.5 text-sm wrap-anywhere">{job.reason}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {ACTIONS.map(({ status, icon: Icon, label, pressed }) => {
            const on = job.status === status
            return (
              <button
                key={status}
                type="button"
                aria-pressed={on}
                aria-label={`${label}: ${job.title} at ${job.company}`}
                onClick={() => onChange({ id: job.id, status: on ? 'new' : status })}
                className="inline-flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground aria-pressed:border-transparent aria-pressed:bg-brand-soft aria-pressed:text-foreground"
              >
                <Icon aria-hidden="true" className="size-4 max-sm:hidden" />
                {on ? pressed : label}
              </button>
            )
          })}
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
      </div>
    </li>
  )
}

export default function Jobs() {
  const [filter, setFilter] = useState<Filter>(noFilter)
  const set = (key: keyof Filter) => (value: string) => setFilter((old) => ({ ...old, [key]: value }))
  const { data, error } = useQuery({
    queryKey: ['jobs'],
    queryFn: () => getJson<JobList>('/jobs', '/api/apps'),
    // The hub reads the sheet again at most every five minutes.
    refetchInterval: 5 * 60_000,
  })
  const change = useChangeStatus()
  // Hiding takes the row away, so offer a way back.
  const [hidden, setHidden] = useState<Job | null>(null)
  const changeStatus = (job: Job) => (next: Change) => {
    setHidden(next.status === 'hidden' ? job : null)
    change.mutate(next)
  }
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
      {change.error && <Problem title="The status was not saved." error={change.error} stale={false} />}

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

      <div role="status">
        {hidden && !change.error && (
          <p className="mb-3 flex flex-wrap items-center gap-x-3 px-1 text-sm sm:px-0">
            <span className="min-w-0 wrap-anywhere">Hid {hidden.title}.</span>
            <button
              type="button"
              onClick={() => changeStatus(hidden)({ id: hidden.id, status: hidden.status === 'closed' ? 'new' : hidden.status })}
              className="min-h-11 rounded-md px-1 font-medium underline"
            >
              Undo
            </button>
          </p>
        )}
      </div>

      <Card>
        {!data || !shown ? (
          <Hatch className="h-72" />
        ) : shown.length > 0 ? (
          <ul className="divide-y">
            {shown.map((job) => <JobRow key={job.id} job={job} onChange={changeStatus(job)} />)}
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
