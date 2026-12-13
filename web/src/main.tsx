import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { apps } from '@/apps/registry'
import { queryClient } from '@/core/api'
import { Automations } from '@/core/Automations'
import { Health } from '@/core/Health'
import { Overview } from '@/core/Overview'
import { RunPage } from '@/core/RunPage'
import { Settings } from '@/core/Settings'
import { ErrorPage, NotFound } from '@/shell/ErrorPage'
import { Shell } from '@/shell/Shell'
import './index.css'

const router = createBrowserRouter([
  {
    Component: Shell,
    children: [
      {
        // Pathless wrapper: errors render inside the shell, so navigation stays usable.
        ErrorBoundary: ErrorPage,
        // Keeps the shell on screen while a lazy page loads on first visit.
        HydrateFallback: () => null,
        children: [
          { path: '/', Component: Overview },
          { path: '/health', Component: Health },
          { path: '/automations', Component: Automations },
          { path: '/automations/runs/:id', Component: RunPage },
          { path: '/settings', Component: Settings },
          ...apps.map((app) => ({ path: app.basePath, children: app.routes })),
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  </StrictMode>,
)
