import { EmptyState, Page } from '@/shell/Page'

export function Overview() {
  return (
    <Page title="Overview" description="Your home lab at a glance.">
      <EmptyState>Service status and recent events will appear here.</EmptyState>
    </Page>
  )
}

export function Health() {
  return (
    <Page title="Health & Logs" description="Service history and the event feed.">
      <EmptyState>Health history and events will appear here.</EmptyState>
    </Page>
  )
}

export function Automations() {
  return (
    <Page title="Automations" description="Your n8n workflows.">
      <EmptyState>Workflows will appear here.</EmptyState>
    </Page>
  )
}

export function Settings() {
  return (
    <Page title="Settings" description="Appearance and service addresses.">
      <EmptyState>Settings will appear here.</EmptyState>
    </Page>
  )
}
