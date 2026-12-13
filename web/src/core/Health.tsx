import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { apps } from '@/apps/registry'
import { Choices } from '@/components/Choices'
import { Select } from '@/components/Select'
import { cn } from '@/lib/utils'
import { Card, Hatch, Page } from '@/shell/Page'
import { useEvents, useHealth, useHistory } from './api'
import { EventList } from './EventList'
import { FailedRuns } from './FailedRuns'
import { HistoryChart, HistoryTable, StatusLegend } from './HistoryChart'
import { StatusBadge } from './status'

const ranges = {
  '24h': { label: '24 hours', hours: 24, bucketHours: 1 },
  '7d': { label: '7 days', hours: 168, bucketHours: 6 },
}
type RangeId = keyof typeof ranges

const EVENT_LIMIT = 50

export function Health() {
  // The service is in the URL so Overview cards can link straight to it.
  const [params, setParams] = useSearchParams()
  const [range, setRange] = useState<RangeId>('24h')
  const [level, setLevel] = useState('')
  const [source, setSource] = useState('')

  const health = useHealth()
  const services = health.data ?? []
  const service = services.find((s) => s.id === params.get('service')) ?? services[0]

  const { hours, bucketHours } = ranges[range]
  const history = useHistory({ hours, bucketHours })
  const buckets = history.data?.find((h) => h.service === service?.id)?.buckets
  const events = useEvents({ level, source, limit: EVENT_LIMIT })

  return (
    <Page title="Health & Logs" description="Service history and the event feed.">
      <div className="mb-3 flex flex-wrap gap-2.5 sm:mb-4">
        {service && (
          <Choices
            label="Service"
            options={services.map((s) => ({ id: s.id, label: s.name }))}
            value={service.id}
            onChange={(id) => setParams({ service: id }, { replace: true })}
          />
        )}
        <Choices
          label="Time range"
          options={Object.entries(ranges).map(([id, r]) => ({ id: id as RangeId, label: r.label }))}
          value={range}
          onChange={setRange}
        />
      </div>

      <Card>
        {service && buckets ? (
          <>
            <div className="mb-1 flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-medium tracking-[-0.02em]">{service.name}</h2>
              <StatusBadge status={service.status} />
            </div>
            <HistoryChart
              // Start each service and range without a highlighted column.
              key={`${service.id} ${range}`}
              label={`${service.name}, last ${ranges[range].label}`}
              buckets={buckets}
              bucketHours={bucketHours}
              latency
            />
            <div className="mt-4">
              <StatusLegend />
            </div>
            <HistoryTable buckets={buckets} bucketHours={bucketHours} />
          </>
        ) : (
          <Hatch className="h-72" />
        )}
      </Card>

      <h2 className="mt-7 mb-3 px-1 text-[22px] font-semibold tracking-[-0.03em] sm:mb-4 sm:px-0">Failed n8n runs</h2>
      <FailedRuns />

      <div className="mt-7 mb-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 sm:mb-4 sm:px-0">
        <h2 className="text-[22px] font-semibold tracking-[-0.03em]">Events</h2>
        <div className="flex flex-wrap gap-x-4 gap-y-2">
          <Select label="Level" value={level} onChange={setLevel}>
            <option value="">All</option>
            <option value="info">Info</option>
            <option value="warn">Warning</option>
            <option value="error">Error</option>
          </Select>
          <Select label="Source" value={source} onChange={setSource}>
            <option value="">All</option>
            {[...services, ...apps].map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
        </div>
      </div>
      <Card className={cn('transition-opacity', events.isPlaceholderData && 'opacity-60')}>
        {events.data === undefined ? (
          <Hatch className="h-40" />
        ) : events.data.length > 0 ? (
          <>
            <EventList events={events.data} showDetail />
            {events.data.length === EVENT_LIMIT && (
              <p className="mt-4 text-[13px] text-muted-foreground">Showing the latest {EVENT_LIMIT} events.</p>
            )}
          </>
        ) : (
          <p className="text-muted-foreground">
            {level || source
              ? 'No events match these filters.'
              : 'Nothing yet. An event appears when a service changes status.'}
          </p>
        )}
      </Card>
    </Page>
  )
}
