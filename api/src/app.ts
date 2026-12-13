import { extname, join } from 'node:path'
import express, { type ErrorRequestHandler } from 'express'
import { apps } from './apps/registry.ts'
import { WEB_DIR } from './config.ts'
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

app.use(express.static(WEB_DIR))

// Pages such as /health exist only in the browser's router, so every page address
// gets index.html. Paths with a file extension are missing files: let those 404.
app.get('/{*path}', (req, res, next) => {
  if (extname(req.path)) return next()
  res.sendFile(join(WEB_DIR, 'index.html'))
})

// Express only treats a handler as an error handler if it takes four arguments.
const onError: ErrorRequestHandler = (error, _req, res, _next) => {
  const status = error.status ?? 500
  // Our own errors and body-parser's set `expose`; anything else stays in the log.
  if (!error.expose) console.error(error)
  res.status(status).json({ error: error.expose ? error.message : 'Internal error' })
}
app.use(onError)
