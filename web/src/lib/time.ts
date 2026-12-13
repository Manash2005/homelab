const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto', style: 'short' })
const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })
const dayClock = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})
const full = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'medium' })

const DAY = 86_400

export function timeAgo(iso: string) {
  const seconds = Math.round((Date.parse(iso) - Date.now()) / 1000)
  if (seconds > -60) return 'just now'
  if (seconds > -3600) return relative.format(Math.round(seconds / 60), 'minute')
  if (seconds > -DAY) return relative.format(Math.round(seconds / 3600), 'hour')
  return relative.format(Math.round(seconds / DAY), 'day')
}

export const fullTime = (iso: string) => full.format(new Date(iso))

/** "2:05 – 3:05 PM"; adds the date when the range shown is longer than a day. */
export function timeSpan(iso: string, hours: number, showDay: boolean) {
  const start = new Date(iso)
  return (showDay ? dayClock : clock).formatRange(start, new Date(start.getTime() + hours * 3_600_000))
}

/** "420 ms", "1.9 s", "12 s", "6 min 49 s" */
export function duration(ms: number) {
  if (ms < 1000) return `${ms} ms`
  const seconds = ms / 1000
  if (seconds < 10) return `${seconds.toFixed(1)} s`
  if (seconds < 60) return `${Math.round(seconds)} s`
  const whole = Math.round(seconds)
  return `${Math.floor(whole / 60)} min ${whole % 60} s`
}
