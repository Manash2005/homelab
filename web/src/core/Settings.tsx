import { Monitor, Moon, Sun } from 'lucide-react'
import { Choices } from '@/components/Choices'
import { ACCENTS, setAccent, setTheme, useAccent, useTheme } from '@/shell/appearance'
import { Card, Hatch, Page } from '@/shell/Page'
import { useHealth } from './api'

export function Settings() {
  const theme = useTheme()
  const accent = useAccent()
  const { data: services } = useHealth()

  return (
    <Page title="Settings" description="Appearance and service addresses.">
      <div className="grid max-w-3xl gap-6">
        <section>
          <h2 className="mb-3 px-1 text-[18px] font-medium tracking-[-0.02em] sm:px-0">Theme</h2>
          <Choices
            label="Theme"
            value={theme}
            onChange={setTheme}
            options={[
              { id: 'light', label: 'Light', icon: <Sun aria-hidden="true" className="size-4" /> },
              { id: 'dark', label: 'Dark', icon: <Moon aria-hidden="true" className="size-4" /> },
              { id: 'system', label: 'System', icon: <Monitor aria-hidden="true" className="size-4" /> },
            ]}
          />
        </section>
        <section>
          <h2 className="mb-3 px-1 text-[18px] font-medium tracking-[-0.02em] sm:px-0">Accent</h2>
          <Choices
            label="Accent"
            value={accent}
            onChange={setAccent}
            options={ACCENTS.map(({ id, label }) => ({
              id,
              label,
              icon: <span aria-hidden="true" className="size-4 rounded-full ring-2 ring-card" style={{ background: id }} />,
            }))}
          />
        </section>
        <Card title="Service addresses">
          {services ? (
            <dl className="divide-y">
              {services.map(({ id, name, url }) => (
                <div key={id} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3 first:pt-0">
                  <dt className="font-medium">{name}</dt>
                  <dd className="wrap-anywhere text-muted-foreground">{url}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <Hatch className="h-32" />
          )}
          <p className="mt-2 text-[13px] text-muted-foreground">
            The hub checks these addresses. Change them in <code>.env</code> on the server, then restart the hub.
          </p>
        </Card>
      </div>
    </Page>
  )
}
