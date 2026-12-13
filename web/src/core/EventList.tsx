import { fullTime, timeAgo } from '@/lib/time'
import { useSourceName, type HubEvent } from './api'
import { LevelIcon } from './status'

/** "from: up · to: down · error: timeout" */
const detailText = (detail: Record<string, unknown>) =>
  Object.entries(detail)
    .filter(([, value]) => value !== null)
    .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
    .join(' · ')

export function EventList({ events, showDetail = false }: { events: HubEvent[]; showDetail?: boolean }) {
  const sourceName = useSourceName()

  return (
    <ul className="divide-y">
      {events.map((event) => (
        <li key={event.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
          <LevelIcon level={event.level} />
          <div className="min-w-0 flex-1">
            <p className="font-medium wrap-anywhere">{event.title}</p>
            <p className="text-[13px] wrap-anywhere text-muted-foreground">
              {sourceName(event.source)}
              {showDetail && event.detail && ` · ${detailText(event.detail)}`}
            </p>
          </div>
          <time
            dateTime={event.createdAt}
            title={fullTime(event.createdAt)}
            className="flex-none pt-0.5 text-[13px] text-muted-foreground"
          >
            {timeAgo(event.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  )
}
