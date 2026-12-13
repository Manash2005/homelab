import { CircleX } from 'lucide-react'
import { useHealth } from '@/core/api'

/** Shown on every page when the hub's own API stops answering. */
export function OfflineBanner() {
  const { isError, data } = useHealth()
  if (!isError) return null
  return (
    <p role="alert" className="mb-5 flex items-start gap-2.5 rounded-card bg-danger-soft p-4">
      <CircleX aria-hidden="true" className="mt-px size-5 flex-none text-danger" strokeWidth={2} />
      <span>
        <strong className="font-semibold">Can’t reach the hub API.</strong>{' '}
        {data ? 'This page shows the last data received.' : 'Check that the hub is running.'} Retrying automatically.
      </span>
    </p>
  )
}
