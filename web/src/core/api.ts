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

export interface FailedRun {
  id: string
  workflowId: string
  /** Null if the workflow was deleted. */
  workflowName: string | null
  startedAt: string | null
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      // The hub is on the local network, so ignore the browser's "no internet" state.
      networkMode: 'always',
    },
  },
})

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(`/api/core${path}`)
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
    queryFn: () => getJson<FailedRun[]>(`/n8n/executions?status=error&limit=${limit}`),
    refetchInterval: SLOW,
  })

/** Display name for an event source: a service, an app, or the raw id. */
export function useSourceName() {
  const { data: services = [] } = useHealth()
  return (id: string) => [...services, ...apps].find((item) => item.id === id)?.name ?? id
}
