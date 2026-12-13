import { fileURLToPath } from 'node:url'

export const PORT = Number(process.env.PORT ?? 4000)

/** The built web app. Absent in dev, where Vite serves it instead. */
export const WEB_DIR = process.env.WEB_DIR ?? fileURLToPath(new URL('../../web/dist', import.meta.url))
