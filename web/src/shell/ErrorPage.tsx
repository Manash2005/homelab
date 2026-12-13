import type { ReactNode } from 'react'
import { Link, useRouteError } from 'react-router'
import { Button } from '@/components/ui/button'
import { EmptyState, Page } from './Page'

function Problem({ title, description, children }: { title: string; description: string; children?: ReactNode }) {
  return (
    <Page title={title} description={description}>
      <EmptyState>
        {children}
        <Button asChild>
          <Link to="/">Go to Overview</Link>
        </Button>
      </EmptyState>
    </Page>
  )
}

export function NotFound() {
  return <Problem title="Page not found" description="Nothing lives at this address." />
}

/** Shown when a page crashes or its bundle fails to load. */
export function ErrorPage() {
  const error = useRouteError()

  return (
    <Problem title="This page failed to load" description="Reload to try again.">
      {error instanceof Error && <span className="mb-4 block">{error.message}</span>}
    </Problem>
  )
}
