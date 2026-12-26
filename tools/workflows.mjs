import { writeFileSync, mkdirSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
const origin = 'https://makarapaday.shop/api/'
const settings = {
  executionOrder: 'v1',
  timezone: 'Africa/Johannesburg',
  saveDataSuccessExecution: 'none',
  saveDataErrorExecution: 'none',
  saveManualExecutions: false,
  executionTimeout: 60,
}
const at = (name, type, typeVersion, parameters) => ({
  id: randomUUID(),
  name,
  type: 'n8n-nodes-base.' + type,
  typeVersion,
  parameters,
})
const poll = (seconds) =>
  at('Poll every ' + seconds + ' seconds', 'scheduleTrigger', 1.3, {
    rule: { interval: [{ field: 'seconds', secondsInterval: seconds }] },
  })
const code = (name, jsCode) => at(name, 'code', 2, { mode: 'runOnceForAllItems', jsCode })
const http = (name, url, body, auth = 'httpHeaderAuth') =>
  at(name, 'httpRequest', 4.4, {
    method: 'POST',
    url,
    ...(auth === 'googleSheetsOAuth2Api'
      ? { authentication: 'predefinedCredentialType', nodeCredentialType: auth }
      : { authentication: 'genericCredentialType', genericAuthType: auth }),
    ...(body ? { sendBody: true, contentType: 'json', specifyBody: 'json', jsonBody: body } : {}),
    options: { timeout: 15000, redirect: { redirect: { followRedirects: false } } },
  })
function write(file, id, title, nodes) {
  const connections = {}
  nodes.forEach((node, i) => {
    node.position = [240 * i, 240]
    if (i) connections[nodes[i - 1].name] = { main: [[{ node: node.name, type: 'main', index: 0 }]] }
  })
  mkdirSync('n8n', { recursive: true })
  writeFileSync(
    'n8n/' + file + '.json',
    JSON.stringify(
      {
        id,
        name: 'Makarapa Day 2026 | ' + title,
        nodes,
        connections,
        settings,
        active: false,
        pinData: {},
        tags: [],
      },
      null,
      2,
    ) + '\n',
  )
}
const send = http(
  'Send with Resend',
  'https://api.resend.com/emails',
  '={{ $json.payload }}',
  'httpBearerAuth',
)
Object.assign(send.parameters, {
  sendHeaders: true,
  headerParameters: {
    parameters: [{ name: 'Idempotency-Key', value: '={{ "makarapa-2026-" + $json.id }}' }],
  },
})
send.parameters.options.batching = { batch: { batchSize: 1, batchInterval: 600 } }
send.onError = 'continueRegularOutput'
const valid = `const seen = new Set()
return $input.first().json.jobs.map(job => {
 const p = job?.payload
 let verdict = 'accepted'
 if (!/^MD-[0-9]{4,}-(Confirmed|Ready|Cancelled)$/.test(job?.id) ||
     !/^[a-f0-9]{64}$/.test(job?.lease) || !Array.isArray(p?.to) || p.to.length !== 1 ||
     !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(p.to[0]) || !p.from || !p.subject || !p.html || !p.text)
    verdict = 'rejected'
 else if (seen.has(job.id)) verdict = 'duplicate'
 else seen.add(job.id)
 return {json:{...job, verdict}, pairedItem:{item:0}}
})`
write('01-collection-email', 'md26MailWorker01', 'Collection email', [
  poll(15),
  http('Claim queued mail', origin + 'claim'),
  code('Validate messages', valid + "\n.filter(item => item.json.verdict === 'accepted')"),
  send,
  code(
    'Match provider receipts',
    `return $input.all().flatMap((item,i) => {
  if (!item.json.id || item.json.error) return []
  const job = $('Validate messages').itemMatching(i).json
  return [{json:{id:job.id,lease:job.lease,provider:item.json.id},pairedItem:{item:i}}]
})`,
  ),
  http('Record acceptance', origin + 'ack', '={{ $json }}'),
])
write('02-orders-to-sheets', 'md26SheetsSync01', 'Order report', [
  poll(45),
  http('Read event report', origin + 'snapshot'),
  code(
    'Check report ranges',
    `const report=$input.first().json
const sizes={'Orders!B7':10,'Lines!B7':9,'Products!B7':7}
if(report.valueInputOption!=='RAW' || !Array.isArray(report.data) || !report.data.length ||
 !report.data.every(d=>Object.hasOwn(sizes,d.range)&&Array.isArray(d.values)&&
 d.values.every(row=>Array.isArray(row)&&row.length===sizes[d.range]))) throw Error('Invalid VIP report')
return [{json:report}]`,
  ),
  http(
    'Update report sheets',
    'https://sheets.googleapis.com/v4/spreadsheets/REPLACE_WITH_SHEET_ID/values:batchUpdate',
    '={{ $json }}',
    'googleSheetsOAuth2Api',
  ),
])
const sample = {
  id: 'MD-0001-Confirmed',
  lease: 'a'.repeat(64),
  payload: {
    from: 'vip@example.test',
    to: ['guest@example.test'],
    subject: 'Test confirmation',
    text: 'VIP 001',
    html: '<p>VIP 001</p>',
  },
}
write('03-offline-check', 'md26OfflineTest1', 'Offline validation test', [
  at('Manual test', 'manualTrigger', 1, {}),
  code(
    'Supply fixtures',
    'return [{json:{jobs:' + JSON.stringify([sample, sample, { id: 'bad', payload: {} }]) + '}}]',
  ),
  code('Validate messages', valid + '\n.map(x=>({json:{id:x.json.id,verdict:x.json.verdict}}))'),
])
