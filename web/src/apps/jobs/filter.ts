// Shape of /api/apps/jobs. Keep in step with api/src/apps/jobs/router.ts.
export interface Job {
  id: string
  fitScore: number
  status: string
  title: string
  company: string
  location: string
  remote: boolean
  level: string
  tags: string[]
  reason: string
  salary: string
  posted: string
  /** Null if the sheet holds no usable web address. */
  link: string | null
  source: string
}

export interface Filter {
  text: string
  level: string
  source: string
  /** '' is everything still worth a look: not hidden, not closed. */
  status: string
}

export const noFilter: Filter = { text: '', level: '', source: '', status: '' }

export function filterJobs(jobs: Job[], { text, level, source, status }: Filter) {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  return jobs.filter((job) => {
    const all = [job.title, job.company, job.location, job.remote && 'remote', ...job.tags].join(' ').toLowerCase()
    return (
      (status ? job.status === status : !['hidden', 'closed'].includes(job.status)) &&
      (!level || job.level === level) &&
      (!source || (job.source === 'himalayas') === (source === 'himalayas')) &&
      words.every((word) => all.includes(word))
    )
  })
}
