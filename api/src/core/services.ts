import { PORT } from '../config.ts'
import { db } from './db.ts'

export interface Service {
  id: string
  name: string
  kind: 'hub' | 'ollama' | 'open-webui' | 'n8n'
  url: string
  healthPath: string
}

export function serviceUrl(key: string) {
  const url = process.env[key]
  if (!url) throw new Error(`Missing ${key}. In dev, copy .env.example to .env in the repo root.`)
  return url.replace(/\/+$/, '')
}

/** Runs at every start, so a URL changed in .env takes effect. `enabled` is left alone. */
export function seedServices() {
  const services: Service[] = [
    { id: 'hub', name: 'Hub', kind: 'hub', url: `http://127.0.0.1:${PORT}`, healthPath: '/api/core/ping' },
    { id: 'ollama', name: 'Ollama', kind: 'ollama', url: serviceUrl('OLLAMA_URL'), healthPath: '/api/tags' },
    { id: 'open-webui', name: 'Open WebUI', kind: 'open-webui', url: serviceUrl('OPEN_WEBUI_URL'), healthPath: '/health' },
    { id: 'n8n', name: 'n8n', kind: 'n8n', url: serviceUrl('N8N_URL'), healthPath: '/healthz' },
  ]
  const upsert = db.prepare(`
    INSERT INTO services (id, name, kind, url, health_path)
    VALUES (@id, @name, @kind, @url, @healthPath)
    ON CONFLICT (id) DO UPDATE SET
      name = excluded.name, kind = excluded.kind, url = excluded.url, health_path = excluded.health_path
  `)
  for (const service of services) upsert.run(service)
}

export function getServices() {
  return db
    .prepare('SELECT id, name, kind, url, health_path AS healthPath FROM services WHERE enabled = 1 ORDER BY rowid')
    .all() as Service[]
}

seedServices()
