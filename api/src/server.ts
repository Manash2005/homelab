import express from 'express'
import { apps } from './apps/registry.ts'

const PORT = 4000

const server = express()

for (const { id, router } of apps) {
  server.use(`/api/apps/${id}`, router)
}

server.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

server.listen(PORT, (error) => {
  if (error) throw error
  console.log(`API listening on http://localhost:${PORT}`)
})
