// Source of the n8n workflow "Hub: list jobs", in n8n's Workflow SDK language.
// The hub calls it to read the Jobs tab and to change a job's status, so the Google
// key stays in n8n. Both webhooks need the header X-Hub-Secret.
const asked = trigger({ type: 'n8n-nodes-base.webhook', version: 2.3, config: { name: 'Hub asks for jobs', parameters: { httpMethod: 'GET', path: 'homelab-jobs', authentication: 'headerAuth', responseMode: 'lastNode', responseData: 'allEntries' }, credentials: { httpHeaderAuth: newCredential('Header Auth account') } } });
const readJobs = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Read jobs', alwaysOutputData: true, credentials: { googleApi: newCredential('Google Service Account account') }, parameters: { resource: 'sheet', operation: 'read', authentication: 'serviceAccount', documentId: { __rl: true, mode: 'id', value: '1nJU7kT7FbfeFxpr7ajWosFlp3CiTVRWOBnyqlRvG6gg', cachedResultName: 'Home Lab jobs' }, sheetName: { __rl: true, mode: 'name', value: 'Jobs' } } }, output: [{ id: 'lever:meesho:1', title: 'Backend Intern', fit_score: 80 }] });
const changed = trigger({ type: 'n8n-nodes-base.webhook', version: 2.3, config: { name: 'Hub changes a status', parameters: { httpMethod: 'POST', path: 'homelab-jobs', authentication: 'headerAuth', responseMode: 'lastNode', responseData: 'allEntries' }, credentials: { httpHeaderAuth: newCredential('Header Auth account') } } });
const text = (id) => ({ id, displayName: id, required: false, defaultMatch: false, display: true, type: 'string', canBeUsedToMatch: true });
const setStatus = node({ type: 'n8n-nodes-base.googleSheets', version: 4.7, config: { name: 'Set status', credentials: { googleApi: newCredential('Google Service Account account') }, parameters: { resource: 'sheet', operation: 'update', authentication: 'serviceAccount', documentId: { __rl: true, mode: 'id', value: '1nJU7kT7FbfeFxpr7ajWosFlp3CiTVRWOBnyqlRvG6gg', cachedResultName: 'Home Lab jobs' }, sheetName: { __rl: true, mode: 'name', value: 'Jobs' }, columns: { mappingMode: 'defineBelow', value: { id: expr('{{ $json.body.id }}'), status: expr('{{ $json.body.status }}') }, matchingColumns: ['id'], schema: [text('id'), text('status')] }, options: { cellFormat: 'RAW' } } }, output: [{ id: 'lever:meesho:1', status: 'saved' }] });

export default workflow('hub-jobs', 'Hub: list jobs', { settings: { timezone: 'Asia/Kolkata', executionTimeout: 60, saveDataSuccessExecution: 'none' } })
  .add(asked)
  .to(readJobs)
  .add(changed)
  .to(setStatus);
