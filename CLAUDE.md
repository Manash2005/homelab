# Home Lab Hub — Project Brief for Claude Code

## 1. What this is

A personal web hub for my home AI lab. One UI, many "apps" over time.

- **Core features (built first):** service health checks, an event/log feed, and one-click navigation to my n8n workflows.
- **App #1:** Job Scraper (job postings, AI tags, fit scores). Added later as a plug-in. See `docs/job-scraper-plan.md`.
- **Future apps:** added as plug-ins without rewiring the shell.

This is a personal, single-user tool on a private network. Keep it practical and lightweight. It runs on a 16 GB laptop that also runs Ollama, n8n and Open WebUI.

## 2. Environment (do not change existing services)

| Item | Value |
|---|---|
| Server | Old Windows laptop, Docker Desktop, always on when plugged in |
| Dev machine | MacBook Air M4 (zsh). Code is written here. |
| Network | Home Wi-Fi LAN, plus Tailscale for access from anywhere |
| Laptop LAN IP | `192.168.0.7` (can change; prefer the Tailscale name) |
| Laptop Tailscale name | `homelab` (confirmed; the Mac is `mac`) |

**Existing services on the laptop:**

| Service | Runs as | Host port | Health endpoint | Notes |
|---|---|---|---|---|
| Ollama | Native Windows app | 11434 | `GET /api/tags` (models), `GET /api/ps` (loaded model) | CPU-only, models `qwen3:4b`, `qwen3:8b`. No auth. |
| Open WebUI | Docker container `open-webui`, volume `open-webui` | 3000 | `GET /health` → `{"status":true}` | |
| n8n 3.5.6 | Docker container `n8n`, volume `n8n_data` | 5678 | `GET /healthz` → `{"status":"ok"}` | Public REST API at `/api/v1/*`, needs `X-N8N-API-KEY` |

From inside a Docker container on the laptop, host services are at `http://host.docker.internal:<port>`.

**Hard rules:**
- Never stop, recreate, rename or remove the `open-webui` or `n8n` containers or their volumes.
- Never expose anything to the public internet (no port forwarding, no public tunnels). Access is LAN or Tailscale only.
- Never commit secrets. Use `.env` (git-ignored) and keep `.env.example` up to date.
- The n8n API key lives only on the server. Never send it to the browser.

## 3. Stack

- **Monorepo** with npm workspaces: `web/` (frontend) and `api/` (backend).
- **web:** Vite + React + TypeScript + Tailwind CSS + shadcn/ui, React Router, TanStack Query (for polling), lucide-react icons, `motion` used sparingly. Follow the current official shadcn + Vite setup docs.
- **api:** Node 24 LTS + Express + TypeScript + better-sqlite3. Health checks run on an in-process scheduler.
- **Production:** a single Docker container named `hub`. The API serves the built web app plus `/api/*` on **port 4000**. SQLite lives in volume `hub_data`. Restart policy `unless-stopped`. Pin the Node 24 base image.
- **Dev on Mac:** Vite dev server proxies `/api` to the local API. The local API reads service URLs from `.env`, pointing at the laptop via its Tailscale name.

Ask before adding dependencies beyond these.

## 4. Design system

`docs/design-reference/fernly-project-dashboard.tsx` is a **visual reference only**.
- Take its look: tokens, shapes, layout feel.
- **Do not** copy its features, data, pages or copy text (no Kanban, calendar, time tracker, team or meeting UI).
- **Do not** paste the file into the app.

Tokens to implement as Tailwind/shadcn CSS variables:

- **Font:** Plus Jakarta Sans. 15px base, tabular numbers.
- **Accent:** a single variable, default `#1d7347`. Derive shades with `color-mix`:
  - 950 = accent 46% + black
  - 800 = accent 76% + black
  - 700 = accent
  - 600 = accent 86% + white (oklab)
  - 400 = accent 60% + white
  - 100 = accent 13% + white
- **Light theme:** background `#e9ebe9`, muted `#f5f6f5`, card `#fdfdfc`, foreground `#131a15`, muted-foreground `#646d67`, border `#e3e7e4`.
- **Dark theme:** background `#0a0e0b`, muted `#111712`, card `#172019`, foreground `#e7eee9`, muted-foreground `#9ba69f`, border `#243029`.
- **Semantic colours:**
  - Amber `#b06d0a` on `#fdf3e2` (dark: `#f0b45a`).
  - Rose `#c23b3b` on `#fdeceb` (dark: `#f39191`).
  - Status mapping: up = accent, degraded = amber, down = rose, unknown/no data = hatched pattern.
- **Shape:**
  - Cards radius 20px; shell panels (sidebar, top bar, main) 26px; buttons and chips fully rounded.
  - Card shadow `0 1px 2px rgb(19 26 21/.04), 0 8px 24px -12px rgb(19 26 21/.10)`.
  - Primary button: vertical gradient accent-700 → accent-950.
  - Hatched diagonal stripes for empty or unknown states.
- **Layout:**
  - Desktop (≥1024px): grouped left sidebar plus top bar.
  - Below 1024px: no sidebar; a floating bottom tab bar instead (phone is a first-class client).
- **Behaviour:**
  - Light/dark toggle and accent choice, both persisted in localStorage.
  - Respect `prefers-reduced-motion`.
  - Visible focus rings, semantic HTML, aria labels.

## 5. Architecture

### App registry (plug-in pattern)
- Each app lives in `web/src/apps/<app-id>/` with a `manifest.ts`: `id`, `name`, `icon`, `basePath`, `navItems`, and lazy-loaded routes.
- The shell builds the sidebar, tab bar and routes from a registry array. Adding an app means adding a folder and one registry line.
- The backend mirrors this: `api/src/apps/<app-id>/router.ts`, mounted at `/api/apps/<app-id>`.
- Core features live in `web/src/core/` and `api/src/core/`, mounted at `/api/core`.

### Navigation
- **Core group:** Overview, Health & Logs, Automations.
- **Apps group:** generated from the registry.
- **General group:** Settings.

### Data model (SQLite, core)
- `services`: id, name, kind, url, health_path, enabled
- `health_checks`: id, service_id, checked_at, status (`up` | `degraded` | `down`), latency_ms, detail (JSON). Keep 7 days and prune older rows.
- `events`: id, created_at, level (`info` | `warn` | `error`), source (service id, `hub`, `n8n`, or app id), title, detail (JSON)

### Health checks
- Run every 60s, with a 5s timeout per service.
- Services: hub (self), ollama, open-webui, n8n.
- Status rules:
  - `up`: expected response.
  - `degraded`: responded but slow (over 2s) or with an unexpected body.
  - `down`: error or timeout.
- **Write an event only on status transitions** (up→down, down→up, and so on), not on every check.
- For Ollama, also record which model is currently loaded (from `/api/ps`).

### Core API
- `GET /api/core/health`: latest status per service.
- `GET /api/core/health/history?service=&hours=24`: uptime data for the bars.
- `GET /api/core/events?level=&source=&limit=`: event feed.
- `POST /api/core/events`: lets n8n and scripts report events (for example, scraper failed).
- `GET /api/core/n8n/workflows`: proxied from n8n API (id, name, active, updatedAt) plus the last execution status.
- `GET /api/core/n8n/executions?status=error&limit=`: recent failed executions.

### n8n deep links
- Build the links **in the browser** from `window.location.hostname` plus port 5678:
  - `/workflow/<id>` for one workflow
  - `/home/workflows` for the list
- This way the same link works over LAN IP or the Tailscale name.

## 6. Pages (core)

- **Overview:** status cards (Hub, Ollama with loaded model, Open WebUI, n8n), 24h uptime bars per service, latest 10 events, quick links (n8n, Open WebUI), and an "Apps" section of cards from the registry.
- **Health & Logs:** service selector, history chart, event table with level/source filters, and failed n8n executions.
- **Automations:** n8n workflow list (name, active badge, last run status, updated), with an "Open in n8n" button per row and an "Open n8n" header button.
- **Settings:** theme, accent, and read-only service URLs.

## 7. Checkpoints

**Work on exactly one checkpoint at a time. At the end of each checkpoint, stop and give me:**
1. What changed and why.
2. Exact commands to verify, labelled **Mac Terminal** or **Windows PowerShell**.
3. What output to expect.

Wait for my confirmation before the next checkpoint. Don't build ahead.

| # | Checkpoint | Done when |
|---|---|---|
| 2 | Repo scaffold: workspaces, web (Vite+React+TS+Tailwind+shadcn), api (Express+TS), theme tokens, empty shell (sidebar, top bar, bottom tab bar, theme toggle), app registry with a placeholder app | `npm run dev` on Mac shows the themed empty shell on desktop and phone widths; light/dark works |
| 3 | API core: SQLite + migrations, services seed, health scheduler, event-on-transition, core health/events endpoints | `curl` on the health endpoints returns real statuses for all 4 services; stopping a service produces a `down` event |
| 4 | Overview + Health & Logs pages wired to the API with polling | Pages show live status; uptime bars render; events filter works |
| 5 | Dockerize: single `hub` container on the laptop, port 4000, volume `hub_data` | `http://homelab:4000` works from Mac and phone, on Wi-Fi and via Tailscale |
| 6 | Automations: n8n API key in `.env`, workflows + failed executions endpoints, deep links | Each "Open in n8n" opens the right workflow |
| 7 | Job Scraper: Google Sheet and n8n workflow | A manual run adds real, scored jobs to the sheet, and a second run adds no duplicates |
| 8 | Job Scraper: Jobs app in the hub, read only | Jobs, filters and apply links work at `http://homelab:4000` on Mac and phone |
| 9 | Job Scraper: Save, Applied and Hide from the hub, then the daily schedule | A change in the hub shows in the sheet, and the 06:00 run adds jobs by itself |

## 8. Working style

- Explain the reasoning behind non-obvious decisions briefly.
- Prefer small, readable files over clever abstractions.
- Keep the setup light on RAM. No extra services (no Redis, no Postgres) unless I ask.
- If something conflicts with the hard rules in section 2, stop and ask.
