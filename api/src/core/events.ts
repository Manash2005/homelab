import { db } from './db.ts'

export const LEVELS = ['info', 'warn', 'error'] as const
export type Level = (typeof LEVELS)[number]

interface EventRow {
  id: number
  created_at: number
  level: Level
  source: string
  title: string
  detail: string | null
}

const toEvent = (row: EventRow) => ({
  id: row.id,
  createdAt: new Date(row.created_at).toISOString(),
  level: row.level,
  source: row.source,
  title: row.title,
  detail: row.detail === null ? null : JSON.parse(row.detail),
})

export function addEvent(event: { level: Level; source: string; title: string; detail?: object; at?: number }) {
  const row = db
    .prepare('INSERT INTO events (created_at, level, source, title, detail) VALUES (?, ?, ?, ?, ?) RETURNING *')
    .get(
      event.at ?? Date.now(),
      event.level,
      event.source,
      event.title,
      event.detail ? JSON.stringify(event.detail) : null,
    )
  return toEvent(row as EventRow)
}

export function listEvents(filter: { level?: Level; source?: string; limit: number }) {
  const rows = db
    .prepare(
      `SELECT * FROM events
       WHERE (@level IS NULL OR level = @level) AND (@source IS NULL OR source = @source)
       ORDER BY id DESC LIMIT @limit`,
    )
    .all({ level: null, source: null, ...filter })
  return (rows as EventRow[]).map(toEvent)
}
