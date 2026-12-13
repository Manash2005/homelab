import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { apps } from '@/apps/registry'
import { Button } from '@/components/ui/button'
import { n8nUrl, openWebUiUrl } from '@/lib/links'
import { Card, Hatch, Page } from '@/shell/Page'
import { useEvents, useHealth, useHistory, type Bucket, type ServiceHealth } from './api'
import { EventList } from './EventList'
import { HistoryChart } from './HistoryChart'
import { StatusBadge } from './status'

const plainErrors: Record<string, string> = {
  timeout: 'No answer within 5 seconds',
  ECONNREFUSED: 'Connection refused',
  ENOTFOUND: 'Host not found',
  slow: 'Answering slowly',
  'unexpected body': 'Unexpected answer',
}

/** One line under the service name: the problem if there is one, else the speed. */
function summary({ status, detail, latencyMs }: ServiceHealth) {
  if (status === null) return 'Waiting for the first check'
  const problem = detail?.error ?? detail?.reason
  if (problem) return plainErrors[problem] ?? problem
  return `Answered in ${latencyMs} ms`
}

function modelText(models: string[] | null | undefined) {
  if (!models) return 'Loaded model unknown'
  return models.length ? `Loaded: ${models.join(', ')}` : 'No model loaded'
}

function ServiceCard({ service, buckets }: { service: ServiceHealth; buckets?: Bucket[] }) {
  return (
    <Card className="flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <h2 className="truncate text-[18px] font-medium tracking-[-0.02em]">
          <Link to={`/health?service=${service.id}`} className="rounded-md hover:underline">
            {service.name}
          </Link>
        </h2>
        <StatusBadge status={service.status} />
      </div>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {summary(service)}
        {service.kind === 'ollama' && service.status !== null && service.status !== 'down' && (
          <span className="block wrap-anywhere">{modelText(service.detail?.loadedModels)}</span>
        )}
      </p>
      <div className="mt-auto pt-4">
        {buckets ? (
          <HistoryChart label={`${service.name}, last 24 hours`} buckets={buckets} bucketHours={1} />
        ) : (
          <Hatch className="h-[92px]" />
        )}
      </div>
    </Card>
  )
}

export function Overview() {
  const health = useHealth()
  const history = useHistory({ hours: 24, bucketHours: 1 })
  const events = useEvents({ limit: 10 })

  return (
    <Page
      title="Overview"
      description="Your home lab at a glance."
      actions={
        <>
          <Button asChild>
            <a href={n8nUrl()} target="_blank" rel="noreferrer">
              Open n8n <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
          <Button asChild variant="secondary" className="bg-card shadow-card hover:bg-accent">
            <a href={openWebUiUrl} target="_blank" rel="noreferrer">
              Open WebUI <ArrowUpRight aria-hidden="true" />
            </a>
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {health.data?.map((service) => (
          <ServiceCard
            key={service.id}
            service={service}
            buckets={history.data?.find((h) => h.service === service.id)?.buckets}
          />
        )) ?? [1, 2, 3, 4].map((n) => <Card key={n}><Hatch className="h-40" /></Card>)}
      </div>

      <div className="mt-3 grid items-start gap-3 sm:mt-4 sm:gap-4 xl:grid-cols-3">
        <Card title="Latest events" className="xl:col-span-2">
          {events.data === undefined ? (
            <Hatch className="h-32" />
          ) : events.data.length > 0 ? (
            <EventList events={events.data} />
          ) : (
            <p className="text-muted-foreground">Nothing yet. An event appears when a service changes status.</p>
          )}
        </Card>
        <Card title="Apps">
          <ul className="-mx-2">
            {apps.map((app) => (
              <li key={app.id}>
                <Link
                  to={app.basePath}
                  className="flex items-center gap-3 rounded-[14px] p-2 font-medium transition-colors hover:bg-accent"
                >
                  <span className="grid size-10 flex-none place-items-center rounded-full bg-brand-soft text-brand-text">
                    <app.icon aria-hidden="true" className="size-5" strokeWidth={1.8} />
                  </span>
                  {app.name}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </Page>
  )
}
