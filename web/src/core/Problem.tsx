import { CircleX } from 'lucide-react'

/** Says why a section has no fresh data, using the hub's own explanation. */
export function Problem({ title, error, stale }: { title: string; error: Error; stale: boolean }) {
  return (
    <p role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl bg-danger-soft p-3.5 last:mb-0">
      <CircleX aria-hidden="true" className="mt-px size-5 flex-none text-danger" strokeWidth={2} />
      <span className="min-w-0 wrap-anywhere">
        <strong className="font-semibold">{title}</strong> {error.message}
        {stale && ' Showing the last data received.'}
      </span>
    </p>
  )
}
