// Turns one n8n execution into a short log: its steps, and every request it sent.
// n8n keeps the full data (over 10 MB for one scraper run), so this picks out only
// what the page shows. Answers, code and credentials never leave the server.

interface Item {
  json?: Record<string, any>
  pairedItem?: { item: number } | number
}
interface NodeRun {
  startTime: number
  executionIndex?: number
  executionTime: number
  executionStatus?: string
  error?: { message?: string; description?: string }
  source?: ({ previousNode: string; previousNodeOutput?: number; previousNodeRun?: number } | null)[]
  data?: Record<string, (Item[] | null)[]>
}
interface Node {
  name: string
  type: string
  parameters?: Record<string, any>
  credentials?: object
}
export interface RawRun {
  id: string
  workflowId: string
  status: string
  mode: string
  startedAt: string | null
  stoppedAt: string | null
  workflowData?: { name: string; nodes: Node[] }
  data?: {
    resultData?: {
      error?: { message?: string; description?: string; node?: { name?: string } }
      lastNodeExecuted?: string
      runData?: Record<string, NodeRun[]>
    }
  }
}

/** Services on the laptop, by port. */
const LOCAL: Record<string, string> = { 11434: 'Ollama', 4000: 'Hub', 3000: 'Open WebUI', 5678: 'n8n' }
/** Sites whose addresses hold nothing private. Others, such as chat webhooks, can carry a secret in the path. */
const PUBLIC_HOSTS = ['api.ashbyhq.com', 'api.lever.co', 'boards-api.greenhouse.io', 'himalayas.app']
const SECRET_PARAM = /key|token|secret|auth|pass|sig|code/i

const text = (value: unknown, max = 300) => (typeof value === 'string' && value ? value.slice(0, max) : null)

function place(address: string) {
  let url: URL
  try {
    url = new URL(address)
  } catch {
    return { service: 'Web', target: 'unknown address' }
  }
  for (const name of [...url.searchParams.keys()]) if (SECRET_PARAM.test(name)) url.searchParams.delete(name)
  const local = ['host.docker.internal', 'localhost', '127.0.0.1'].includes(url.hostname) && LOCAL[url.port]
  return {
    service: local || url.hostname,
    // n8n's own paths can be webhooks, and a webhook's path is its secret.
    target: (local && local !== 'n8n') || PUBLIC_HOSTS.includes(url.hostname) ? url.pathname + url.search : '(address hidden)',
  }
}

/** Error text from other services, without addresses, keys or passwords they may repeat. */
function errorText(value: unknown, max = 300) {
  if (typeof value !== 'string') return null
  // Cut first, so a huge text stays cheap; then drop the last word, which may be half a key.
  const input = value.length > 4000 ? value.slice(0, 4000).replace(/\S{1,200}$/, '') : value
  const safe = input
    .replace(/\b[a-z][a-z0-9+.-]{0,20}:\/\/[^\s"'<>\\]+/gi, (address) => place(address).service)
    .replace(/\b(bearer|basic)\s+[^\s"',]+/gi, '$1 (hidden)')
    .replace(/[^\s:@"']+:[^\s@"']+@/g, '(hidden)@')
    // Secrets come quoted, escaped, in lists or cut short. Hide all that follows the name
    // instead of guessing where the value ends; n8n has the full text.
    .replace(/(key|token|secret|passw(?:or)?d|pwd|signature|authorization|cookie)[\\"']*\s*[:=][\s\S]*/i, '$1: (hidden)')
    .replace(/[\w+/=-]{24,}/g, (word) => (/\d/.test(word) && /[a-z]/i.test(word) ? '(hidden)' : word))
  return text(safe, max)
}

/** The node's address: fixed text, or `{{ $json.field }}` filled in from its input. */
function address(node: Node, input?: Item) {
  const url = String(node.parameters?.url ?? '')
  const field = url.match(/^=\s*\{\{\s*\$json\.(\w+)\s*\}\}\s*$/)?.[1]
  return field ? String(input?.json?.[field] ?? '') : url.replace(/^=/, '')
}

const isHttp = (node: Node) => node.type.endsWith('.httpRequest')

/** What a non-HTTP node talks to, or null if it works inside n8n. */
function integration({ type, credentials }: Node) {
  if (/ollama/i.test(type)) return 'Ollama'
  if (!credentials) return null
  const name = type.split('.').pop()!.replace(/([a-z])([A-Z])/g, '$1 $2')
  return name[0].toUpperCase() + name.slice(1)
}

const pairIndex = ({ pairedItem }: Item, fallback: number) =>
  typeof pairedItem === 'number' ? pairedItem : (pairedItem?.item ?? fallback)

function requestsOf(node: Node, run: NodeRun, runData: Record<string, NodeRun[]>) {
  const http = isHttp(node)
  const service = integration(node)
  if (!http && !service) return []

  const source = run.source?.[0]
  const inputs =
    (source && runData[source.previousNode]?.[source.previousNodeRun ?? 0]?.data?.main?.[source.previousNodeOutput ?? 0]) || []
  const outputs = Object.values(run.data ?? {}).flat(2).filter((item) => item !== null)
  const common = { step: node.name, startedAt: new Date(run.startTime).toISOString() }

  if (!http) {
    const sheet = node.parameters?.sheetName
    const failure = run.error ?? outputs.find((item) => item.json?.error)?.json?.error
    return [{
      ...common,
      service: service!,
      method: text(node.parameters?.operation) ?? 'call',
      target: text(sheet?.value) ?? '',
      subject: null,
      ok: !failure,
      result: failure ? (errorText(failure.message ?? failure) ?? 'Failed') : `${outputs.length} ${outputs.length === 1 ? 'item' : 'items'}`,
      durationMs: run.executionTime,
    }]
  }

  // An HTTP node sends one request per input item.
  return (inputs.length ? inputs : [{} as Item]).map((input, index) => {
    const answer = outputs.find((item, at) => pairIndex(item, at) === index)?.json
    const failure = run.error ?? answer?.error
    const code = Number(answer?.statusCode) || null
    const tokens = answer?.model && answer.eval_count ? `${answer.model}, ${answer.eval_count} tokens` : null
    return {
      ...common,
      ...place(address(node, input)),
      method: text(node.parameters?.method) ?? 'GET',
      subject: text(input.json?.title ?? input.json?.job?.title ?? input.json?.company, 120),
      ok: !failure && (code === null || code < 400),
      result: failure ? (errorText(failure.message ?? failure) ?? 'Failed') : code ? `HTTP ${code}` : (tokens ?? 'Answered'),
      // n8n times the whole step, so a step with many requests has no time for each.
      durationMs: inputs.length > 1 ? null : run.executionTime,
    }
  })
}

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0)

export function summarizeRun(raw: RawRun) {
  const { error, lastNodeExecuted, runData = {} } = raw.data?.resultData ?? {}
  const nodes = (raw.workflowData?.nodes ?? []).filter((node) => !node.type.endsWith('.stickyNote'))

  const steps = nodes.map((node) => {
    const runs = runData[node.name] ?? []
    const requests = runs.flatMap((run) => requestsOf(node, run, runData))
    const hosts = [...new Set(requests.map((request) => request.service))]
    const fixed = isHttp(node) ? (String(node.parameters?.url).startsWith('=') ? 'Web' : place(address(node)).service) : integration(node)
    const failed = runs.some((run) => run.error || run.executionStatus === 'error')
    return {
      step: {
        name: node.name,
        service: hosts.length > 1 ? `${hosts[0]} and ${hosts.length - 1} more` : (hosts[0] ?? fixed),
        status: !runs.length ? 'skipped' : failed ? 'error' : requests.some((r) => !r.ok) ? 'warn' : 'success',
        runs: runs.length,
        items: sum(runs.map((run) => Object.values(run.data ?? {}).flat(2).filter(Boolean).length)),
        durationMs: sum(runs.map((run) => run.executionTime)),
      },
      requests,
      order: runs[0]?.executionIndex ?? Infinity,
    }
  })
  steps.sort((a, b) => (a.order === b.order ? 0 : a.order - b.order))

  return {
    id: raw.id,
    workflowId: raw.workflowId,
    workflowName: raw.workflowData?.name ?? null,
    status: raw.status,
    mode: raw.mode,
    startedAt: raw.startedAt,
    stoppedAt: raw.stoppedAt,
    error: error
      ? {
          step: error.node?.name ?? lastNodeExecuted ?? null,
          message: errorText(error.message) ?? 'Failed',
          description: errorText(error.description, 600),
        }
      : null,
    steps: steps.map(({ step }) => step),
    requests: steps.flatMap(({ requests }) => requests).sort((a, b) => a.startedAt.localeCompare(b.startedAt)),
  }
}
