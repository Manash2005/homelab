import express, { type ErrorRequestHandler } from 'express'
import { apps } from './apps/registry.ts'
import core from './core/router.ts'

export const app = express()

app.use(express.json())
app.use('/api/core', core)
for (const { id, router } of apps) {
  app.use(`/api/apps/${id}`, router)
}

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Express only treats a handler as an error handler if it takes four arguments.
const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error.status ?? 500
  if (status >= 500) console.error(error)
  res.status(status).json({ error: status >= 500 ? 'Internal error' : error.message })
}
app.use(onError)
