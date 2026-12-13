// Source of the n8n workflow "Job scraper", in n8n's Workflow SDK language.
// build.mjs replaces RULES(...) with those functions from the tested rules.js.
const sheet = { __rl: true, mode: 'id', value: '1nJU7kT7FbfeFxpr7ajWosFlp3CiTVRWOBnyqlRvG6gg', cachedResultName: 'Home Lab jobs' };
const jobsTab = { __rl: true, mode: 'name', value: 'Jobs' };
const google = { googleApi: newCredential('Google Sheets service account') };
const hubEvents = 'http://host.docker.internal:4000/api/core/events';

const runNow = trigger({ type: 'n8n-nodes-base.manualTrigger', version: 1, config: { name: 'Run now' } });
const everyMorning = trigger({ type: 'n8n-nodes-base.scheduleTrigger', version: 1.4, config: { name: 'Every day at 06:00', parameters: { rule: { interval: [{ field: 'days', daysInterval: 1, triggerAtHour: 6, triggerAtMinute: 0 }] } } } });
const onFailure = trigger({ type: 'n8n-nodes-base.errorTrigger', version: 1, config: { name: 'If a run fails' } });

const readCompanies = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Read companies', credentials: google, parameters: { resource: 'sheet', operation: 'read', authentication: 'serviceAccount', documentId: sheet, sheetName: { __rl: true, mode: 'name', value: 'Companies' } } }, output: [{ board: 'lever', slug: 'meesho', company: 'Meesho' }] });
const readProfile = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Read profile', executeOnce: true, credentials: google, parameters: { resource: 'sheet', operation: 'read', authentication: 'serviceAccount', documentId: sheet, sheetName: { __rl: true, mode: 'name', value: 'Profile' } } }, output: [{ field: 'Web skills', value: 'React' }] });
const readKnown = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Read known jobs', executeOnce: true, alwaysOutputData: true, credentials: google, parameters: { resource: 'sheet', operation: 'read', authentication: 'serviceAccount', documentId: sheet, sheetName: jobsTab } }, output: [{ id: 'lever:meesho:1', status: 'new', source: 'lever:meesho', last_seen: '2026-12-13' }] });

const listFeeds = node({ type: 'n8n-nodes-base.code', version: 2, config: { name: 'List feeds', parameters: { mode: 'runOnceForAllItems', jsCode: RULES(listSources) + "\nreturn listSources($('Read companies').all().map((item) => item.json)).map((json) => ({ json }))" } }, output: [{ board: 'lever', slug: 'meesho', source: 'lever:meesho', company: 'Meesho', url: 'https://api.lever.co/v0/postings/meesho?mode=json' }] });

const fetchFeeds = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Fetch feeds', onError: 'continueRegularOutput', parameters: { url: expr('{{ $json.url }}'), options: { timeout: 30000, batching: { batch: { batchSize: 1, batchInterval: 1000 } }, response: { response: { fullResponse: true, neverError: true } } } } }, output: [{ statusCode: 200, body: [] }] });

const sortJobs = node({ type: 'n8n-nodes-base.code', version: 2, config: { name: 'Choose jobs', parameters: { mode: 'runOnceForAllItems', jsCode: RULES(parseJobs, findUpdates, pickNew) + `
const LIMIT = 25
const now = Date.now()
const sources = $('List feeds').all().map((item) => item.json)
const known = $('Read known jobs').all().map((item) => item.json).filter((row) => row.id)
const jobs = []
const answered = new Set()
const failed = new Set()
$input.all().forEach((item, index) => {
  const source = sources[item.pairedItem?.item ?? index]
  const { statusCode, body } = item.json
  if (statusCode === 200 && typeof body === 'object') {
    answered.add(source.source)
    jobs.push(...parseJobs(source, body))
  } else failed.add(source.source)
})
for (const source of failed) answered.delete(source)
const items = [
  ...findUpdates(jobs, known, answered, now).map((row) => ({ kind: 'update', ...row })),
  ...pickNew(jobs, known, now, LIMIT).map((job) => ({ kind: 'new', ...job })),
]
if (failed.size) {
  items.push({ kind: 'problem', event: { level: 'warn', source: 'jobs', title: 'Job scraper: ' + failed.size + ' feed(s) did not answer', detail: { feeds: [...failed].join(', ') } } })
}
return items.map((json) => ({ json }))` } }, output: [{ kind: 'new', id: 'lever:meesho:1', title: 'Backend Intern', detailUrl: '' }] });

const route = switchCase({ version: 3.5, config: { name: 'What is it?', parameters: { mode: 'rules', rules: { values: [
  { renameOutput: true, outputKey: 'Known job', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and', conditions: [{ leftValue: expr('{{ $json.kind }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'update' }] } },
  { renameOutput: true, outputKey: 'Problem', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and', conditions: [{ leftValue: expr('{{ $json.kind }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'problem' }] } },
  { renameOutput: true, outputKey: 'New job', conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict' }, combinator: 'and', conditions: [{ leftValue: expr('{{ $json.kind }}'), operator: { type: 'string', operation: 'equals' }, rightValue: 'new' }] } },
] } } } });

const updateKnown = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Update known jobs', credentials: google, parameters: { resource: 'sheet', operation: 'appendOrUpdate', authentication: 'serviceAccount', documentId: sheet, sheetName: jobsTab, columns: { mappingMode: 'autoMapInputData', value: {}, matchingColumns: ['id'], schema: [] }, options: { cellFormat: 'RAW', handlingExtraData: 'ignoreIt' } } }, output: [{ id: 'lever:meesho:1' }] });
const tellHub = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Tell the hub', onError: 'continueRegularOutput', parameters: { method: 'POST', url: hubEvents, sendBody: true, specifyBody: 'json', jsonBody: expr('{{ JSON.stringify($json.event) }}') } }, output: [{ id: 1 }] });
const tellHubFailed = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Tell the hub it failed', onError: 'continueRegularOutput', parameters: { method: 'POST', url: hubEvents, sendBody: true, specifyBody: 'json', jsonBody: expr("{{ JSON.stringify({ level: 'error', source: 'jobs', title: 'Job scraper failed', detail: { error: ($json.execution?.error?.message ?? 'unknown').slice(0, 300), step: $json.execution?.lastNodeExecuted ?? '' } }) }}") } }, output: [{ id: 1 }] });

const eachJob = splitInBatches({ version: 3, config: { name: 'One job at a time', parameters: { batchSize: 1 } } });
const needsText = ifElse({ version: 2.4, config: { name: 'Description missing?', parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'strict', version: 2 }, combinator: 'and', conditions: [{ leftValue: expr('{{ $json.detailUrl }}'), operator: { type: 'string', operation: 'notEmpty', singleValue: true }, rightValue: '' }] } } } });
const readText = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Read description', onError: 'continueRegularOutput', parameters: { url: expr('{{ $json.detailUrl }}'), options: { timeout: 30000 } } }, output: [{ content: 'Build APIs' }] });
const writePrompt = node({ type: 'n8n-nodes-base.code', version: 2, config: { name: 'Write prompt', parameters: { mode: 'runOnceForEachItem', jsCode: RULES(plainText, buildScoreRequest) + `
const job = { ...$('One job at a time').item.json }
if (job.detailUrl) job.description = plainText($json.content)
const profile = $('Read profile').all().map((item) => item.json)
return { json: { job, request: buildScoreRequest(job, profile) } }` } }, output: [{ job: {}, request: {} }] });
const askOllama = node({ type: 'n8n-nodes-base.httpRequest', version: 4.5, config: { name: 'Score with Ollama', onError: 'continueRegularOutput', parameters: { method: 'POST', url: 'http://host.docker.internal:11434/api/chat', sendBody: true, specifyBody: 'json', jsonBody: expr('{{ JSON.stringify($json.request) }}'), options: { timeout: 180000 } } }, output: [{ message: { content: '{}' } }] });
const makeRow = node({ type: 'n8n-nodes-base.code', version: 2, config: { name: 'Make row', parameters: { mode: 'runOnceForEachItem', jsCode: RULES(toRow) + `
const profile = $('Read profile').all().map((item) => item.json)
return { json: toRow($('Write prompt').item.json.job, $json, profile, Date.now()) ?? { skipped: true } }` } }, output: [{ id: 'lever:meesho:1', fit_score: 80 }] });
const keepScored = node({ type: 'n8n-nodes-base.filter', version: 2.4, config: { name: 'Keep scored jobs', parameters: { conditions: { options: { caseSensitive: true, leftValue: '', typeValidation: 'loose', version: 2 }, combinator: 'and', conditions: [{ leftValue: expr("{{ $json.id ?? '' }}"), operator: { type: 'string', operation: 'notEmpty', singleValue: true }, rightValue: '' }] } } }, output: [{ id: 'lever:meesho:1', fit_score: 80 }] });
const addJobs = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Add new jobs', credentials: google, parameters: { resource: 'sheet', operation: 'append', authentication: 'serviceAccount', documentId: sheet, sheetName: jobsTab, columns: { mappingMode: 'autoMapInputData', value: {}, schema: [] }, options: { cellFormat: 'RAW', handlingExtraData: 'ignoreIt' } } }, output: [{ id: 'lever:meesho:1' }] });

export default workflow('job-scraper', 'Job scraper', { settings: { timezone: 'Asia/Kolkata', executionTimeout: 3600 } })
  .add(runNow)
  .to(readCompanies)
  .to(readProfile)
  .to(readKnown)
  .to(listFeeds)
  .to(fetchFeeds)
  .to(sortJobs)
  .to(route
    .onCase(0, updateKnown)
    .onCase(1, tellHub)
    .onCase(2, eachJob
      .onDone(keepScored.to(addJobs))
      .onEachBatch(needsText
        .onTrue(readText.to(writePrompt))
        .onFalse(writePrompt))))
  .add(writePrompt.to(askOllama.to(makeRow.to(nextBatch(eachJob)))))
  .add(everyMorning)
  .to(readCompanies)
  .add(onFailure)
  .to(tellHubFailed);
