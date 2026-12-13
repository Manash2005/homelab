import { httpError } from './http.ts'
import { summarizeRun, type RawRun } from './runs.ts'
import { serviceUrl } from './services.ts'

const TIMEOUT_MS = 10_000
/** One run with all its data is over 10 MB. */
const RUN_TIMEOUT_MS = 60_000

export const RUN_STATUSES = ['error', 'success', 'running', 'waiting', 'canceled'] as const

// Only the fields used here. n8n also sends each workflow's full contents, so
// responses are always mapped, never passed through.
interface N8nWorkflow {
  id: string
  name: string
  active: boolean
  isArchived: boolean
  updatedAt: string
}
interface N8nExecution {
  id: string
  workflowId: string
  status: string
  startedAt: string | null
  stoppedAt: string | null
}

/** The API key is added here and goes nowhere else. */
async function n8nFetch<T>(path: string, params: Record<string, string>, timeout = TIMEOUT_MS): Promise<T> {
  const key = process.env.N8N_API_KEY
  if (!key) throw httpError(503, 'N8N_API_KEY is not set. Add it to .env where the hub runs, then restart the hub.')

  let res: Response
  try {
    res = await fetch(`${serviceUrl('N8N_URL')}/api/v1${path}?${new URLSearchParams(params)}`, {
      headers: { 'X-N8N-API-KEY': key },
      signal: AbortSignal.timeout(timeout),
    })
  } catch {
    throw httpError(502, 'n8n did not answer.')
  }
  if (res.status === 401 || res.status === 403) {
    throw httpError(502, 'n8n rejected the API key. It may have expired or lack read access.')
  }
  if (res.status === 404) throw httpError(404, 'n8n does not have this. It may have been deleted.')
  if (!res.ok) throw httpError(502, `n8n answered with HTTP ${res.status}.`)
  try {
    return (await res.json()) as T
  } catch {
    throw httpError(502, 'n8n stopped answering.')
  }
}

const n8nGet = async <T>(path: string, params: Record<string, string>) =>
  (await n8nFetch<{ data: T[] }>(path, params)).data

// ponytail: first 100 workflows only; follow nextCursor if there are ever more.
const fetchWorkflows = () => n8nGet<N8nWorkflow>('/workflows', { limit: '100', excludePinnedData: 'true' })

/** Without a status, n8n leaves out the runs that are still going. */
const fetchRunning = () => n8nGet<N8nExecution>('/executions', { status: 'running', limit: '100' })

export async function listWorkflows() {
  const [all, running] = await Promise.all([fetchWorkflows(), fetchRunning()])
  const workflows = all.filter((workflow) => !workflow.isArchived)
  workflows.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name))

  // One small request each: a shared list of recent runs would miss workflows
  // that run rarely.
  return Promise.all(
    workflows.map(async ({ id, name, active, updatedAt }) => {
      const [latest] = await n8nGet<N8nExecution>('/executions', { workflowId: id, limit: '1' })
      const run = running.find((r) => r.workflowId === id) ?? latest
      return {
        id,
        name,
        active,
        updatedAt,
        lastRun: run ? { id: run.id, status: run.status, startedAt: run.startedAt } : null,
      }
    }),
  )
}

export async function listExecutions(filter: { status?: string; limit: number }) {
  const params: Record<string, string> = { limit: String(filter.limit) }
  if (filter.status) params.status = filter.status
  const [listed, active, workflows] = await Promise.all([
    n8nGet<N8nExecution>('/executions', params),
    filter.status ? [] : fetchRunning(),
    fetchWorkflows(),
  ])
  const runs = [...new Map([...listed, ...active].map((run) => [run.id, run])).values()]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .slice(0, filter.limit)
  const names = new Map(workflows.map((workflow) => [workflow.id, workflow.name]))

  return runs.map(({ id, workflowId, status, startedAt, stoppedAt }) => ({
    id,
    workflowId,
    workflowName: names.get(workflowId) ?? null,
    status,
    startedAt,
    stoppedAt,
  }))
}

// Finished runs never change, and reading one is slow, so keep the short version.
const finished = new Map<string, ReturnType<typeof summarizeRun>>()

export async function getRun(id: string) {
  const known = finished.get(id)
  if (known) return known
  const run = summarizeRun(await n8nFetch<RawRun>(`/executions/${id}`, { includeData: 'true' }, RUN_TIMEOUT_MS))
  if (run.stoppedAt && !['running', 'new', 'waiting'].includes(run.status)) {
    finished.set(id, run)
    if (finished.size > 30) finished.delete(finished.keys().next().value!)
  }
  return run
}
