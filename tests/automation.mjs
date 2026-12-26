// Run only with an isolated n8n executable on PATH. All endpoints use a loopback stub.
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { open } from '../server/store.js'
const dir = mkdtempSync(join(tmpdir(), 'md-test-')),
  workflows = join(dir, 'imports')
mkdirSync(workflows)
const store = open(':memory:')
const now = Date.parse('2026-12-28T15:00:00+02:00')
store.handle('desk', 'toggle', { enabled: true })
for (const table of ['001', '002']) {
  store.add({
    table,
    code: 'local' + table,
    name: 'Sample',
    plan: 'VIP6',
    email: 'test' + table + '@example.test',
  })
  store.tx(() =>
    store.handle(
      table,
      'place',
      {
        key: 'event-local-test-' + table,
        expected: 2180,
        cart: { brut: 1, 'jameson-shot': 2 },
        adult: true,
      },
      now,
    ),
  )
}
let reports = 0
const accepted = [],
  mail = []
const api = createServer(async (req, res) => {
  let raw = ''
  for await (const chunk of req) raw += chunk
  const d = JSON.parse(raw || '{}')
  let result
  if (req.url === '/claim') result = store.tx(() => store.claim('vip@example.test'))
  if (req.url === '/ack') {
    result = store.tx(() => store.ack(d))
    accepted.push(d)
  }
  if (req.url === '/snapshot') result = store.snapshot()
  if (req.url === '/send') {
    const k = req.headers['idempotency-key']
    mail.push({ key: k, body: d })
    result = { id: 'provider-' + k }
  }
  if (req.url === '/sheet') {
    assert.deepEqual(d, store.snapshot())
    assert.equal(d.data[0].values.length, 2)
    assert.equal(d.data[1].values.length, 4)
    assert.equal(d.data[2].values.length, 56)
    result = { totalUpdatedSheets: 3 }
    reports++
  }
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify(result))
})
await new Promise((r) => api.listen(0, '127.0.0.1', r))
const origin = 'http://127.0.0.1:' + api.address().port
const ids = []
for (const file of ['01-collection-email', '02-orders-to-sheets']) {
  const data = JSON.parse(readFileSync('n8n/' + file + '.json'))
  data.id += 'Mock'
  ids.push(data.id)
  for (const node of data.nodes) {
    const p = node.parameters
    if (node.type.endsWith('scheduleTrigger')) {
      node.type = 'n8n-nodes-base.manualTrigger'
      node.typeVersion = 1
      node.parameters = {}
    } else if (node.type.endsWith('httpRequest')) {
      const u = new URL(p.url)
      const route =
        u.hostname === 'api.resend.com'
          ? 'send'
          : u.hostname === 'sheets.googleapis.com'
            ? 'sheet'
            : u.pathname.split('/').pop()
      assert.ok(['send', 'sheet', 'claim', 'ack', 'snapshot'].includes(route))
      p.url = origin + '/' + route
      p.authentication = 'none'
      delete p.nodeCredentialType
      delete p.genericAuthType
    }
  }
  writeFileSync(join(workflows, file + '.json'), JSON.stringify(data))
}
async function run(...args) {
  const env = {
    ...process.env,
    N8N_USER_FOLDER: dir,
    N8N_DIAGNOSTICS_ENABLED: 'false',
    N8N_VERSION_NOTIFICATIONS_ENABLED: 'false',
    N8N_TEMPLATES_ENABLED: 'false',
    N8N_RUNNERS_BROKER_PORT: '5688',
  }
  const { stdout } = await promisify(execFile)('n8n', args, { env, timeout: 120000, maxBuffer: 5000000 })
  if (args[0] === 'execute') {
    const output = JSON.parse(stdout.slice(stdout.indexOf('{\n  "data"')))
    assert.equal(output.status, 'success')
    console.log(output.data.resultData.lastNodeExecuted, output.status)
  }
}
try {
  await run('import:workflow', '--separate', '--input=' + workflows)
  for (const id of ids) await run('execute', '--id=' + id, '--rawOutput')
  assert.equal(reports, 1)
  assert.equal(accepted.length, 2)
  assert.equal(mail.length, 2)
  for (const a of accepted) {
    assert.equal(a.provider, 'provider-makarapa-2026-' + a.id)
    const sent = mail.find((m) => m.key === 'makarapa-2026-' + a.id)
    assert.ok(sent.body.html.includes('Collection code'))
    assert.ok(sent.body.text.includes('R2,180'))
  }
  assert.deepEqual(store.claim('vip@example.test'), { jobs: [] })
  assert.ok(store.orders().every((o) => o.email === 'Sent'))
  console.log('Verified local email, acknowledgements and all report ranges.')
} finally {
  api.close()
  store.db.close()
}
