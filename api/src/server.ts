import { app } from './app.ts'
import { PORT } from './config.ts'
import { startScheduler } from './core/health.ts'

app.listen(PORT, (error) => {
  if (error) throw error
  console.log(`API listening on http://localhost:${PORT}`)
  // Started here because the hub also checks itself over HTTP.
  startScheduler()
})
