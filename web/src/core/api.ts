import { keepPreviousData, QueryClient, useQuery } from '@tanstack/react-query'
import { apps } from '@/apps/registry'

// Response shapes of /api/core. Keep in step with api/src/core.
export type Status = 'up' | 'degraded' | 'down'
export type Level = 'info' | 'warn' | 'error'

export interface ServiceHealth {
  id: string
  name: string
  kind: string
  url: string
  /** The three fields below are null until the first check. */
  status: Status | null
  latencyMs: number | null
  checkedAt: string | null
  detail: { error?: string; reason?: string; loadedModels?: string[] | null } | null
}

export interface Bucket {
  start: string
  up: number
  degraded: number
  down: number
  avgLatencyMs: number | null
}

export interface HubEvent {
  id: number
  createdAt: string
  level: Level
  source: string
  title: string
  detail: Record<string, unknown> | null
}

export interface Workflow {
  id: string
  name: string
  active: boolean
  updatedAt: string
  lastRun: { id: string; status: string; startedAt: string | null } | null
}

export interface Run {
  id: string
  workflowId: string
  /** Null if the workflow was deleted. */
  workflowName: string | null
  status: string
  startedAt: string | null
  stoppedAt: string | null
}

export interface RunStep {
  name: string
  /** Who the step talks to; null if it works inside n8n. */
  service: string | null
  status: 'success' | 'warn' | 'error' | 'skipped'
  runs: number
  items: number
  durationMs: number
}

export interface RunRequest {
  step: string
  startedAt: string
  service: string
  method: string
  target: string
  /** What it was about, such as a job title. */
  subject: string | null
  ok: boolean
  result: string
  /** Null when n8n timed several requests as one. */
  durationMs: number | null
}

export interface RunLog extends Run {
  mode: string
  error: { step: string | null; message: string; description: string | null } | null
  steps: RunStep[]
  requests: RunRequest[]
}

const ACTIVE = ['running', 'new', 'waiting']
export const isActive = (run: Run) => ACTIVE.includes(run.status)

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      // The hub is on the local network, so ignore the browser's "no internet" state.
      networkMode: 'always',
    },
  },
})

export async function getJson<T>(path: string, base = '/api/core', init?: RequestInit): Promise<T> {
  const res = await fetch(base + path, init)
  if (!res.ok) {
    // The hub explains its errors as {"error": "..."}; a dead dev proxy sends nothing.
    const body = await res.json().catch(() => null)
    throw new Error(body?.error ?? `The hub answered with HTTP ${res.status}.`)
  }
  return res.json()
}

// Polling stops by itself while the browser tab is hidden.
const FAST = 15_000
const SLOW = 60_000

export const useHealth = () =>
  useQuery({ queryKey: ['health'], queryFn: () => getJson<ServiceHealth[]>('/health'), refetchInterval: FAST })

/** Without `service`, returns the history of every service. */
export function useHistory(range: { service?: string; hours: number; bucketHours: number }) {
  const params = new URLSearchParams({ hours: String(range.hours), bucketHours: String(range.bucketHours) })
  if (range.service) params.set('service', range.service)
  return useQuery({
    queryKey: ['history', range],
    queryFn: () => getJson<{ service: string; buckets: Bucket[] }[]>(`/health/history?${params}`),
    refetchInterval: SLOW,
  })
}

export function useEvents(filter: { level?: string; source?: string; limit: number }) {
  const params = new URLSearchParams({ limit: String(filter.limit) })
  if (filter.level) params.set('level', filter.level)
  if (filter.source) params.set('source', filter.source)
  return useQuery({
    queryKey: ['events', filter],
    queryFn: () => getJson<HubEvent[]>(`/events?${params}`),
    refetchInterval: FAST,
    // Keep the old rows on screen while a new filter loads.
    placeholderData: keepPreviousData,
  })
}

export const useWorkflows = () =>
  useQuery({
    queryKey: ['workflows'],
    queryFn: () => getJson<Workflow[]>('/n8n/workflows'),
    refetchInterval: SLOW,
  })

export const useFailedRuns = (limit: number) =>
  useQuery({
    queryKey: ['failed-runs', limit],
    queryFn: () => getJson<Run[]>(`/n8n/executions?status=error&limit=${limit}`),
    refetchInterval: SLOW,
  })

export const useRuns = (limit: number) =>
  useQuery({
    queryKey: ['runs', limit],
    queryFn: () => getJson<Run[]>(`/n8n/executions?limit=${limit}`),
    refetchInterval: FAST,
  })

export const useRun = (id: string) =>
  useQuery({
    queryKey: ['run', id],
    queryFn: () => getJson<RunLog>(`/n8n/executions/${id}`),
    // A finished run never changes.
    refetchInterval: ({ state }) => (state.data && !isActive(state.data) ? false : FAST),
  })

/** Display name for an event source: a service, an app, or the raw id. */
export function useSourceName() {
  const { data: services = [] } = useHealth()
  return (id: string) => [...services, ...apps].find((item) => item.id === id)?.name ?? id
}
