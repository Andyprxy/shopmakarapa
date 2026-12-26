import { readFileSync, writeFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { open, file } from '../server/store.js'
import { packages } from '../assets/js/config.js'
import { requireThat } from '../assets/js/model.js'
import { pathToFileURL } from 'node:url'
// Excel CSV (comma or semicolon separators, quoted fields and UTF-8 BOM).
export function parse(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  const start = lines.findIndex((l) => /Table[,;]Guest[,;]Email[,;]Package/i.test(l.replaceAll('"', '')))
  requireThat(start >= 0, 'Export VIPs as CSV UTF-8. Keep the Table, Guest, Email and Package headings.')
  const sep = lines[start].includes(';') ? ';' : ','
  // The workbook has a navigation marker in A6. Locate the header itself.
  const offset = lines[start]
    .replaceAll('"', '')
    .split(sep)
    .findIndex((label) => label.trim().toLowerCase() === 'table')
  requireThat(offset >= 0, 'Missing Table header.')
  const creditIndex = lines[start].replaceAll('"','').split(sep).findIndex(v=>v.trim().toLowerCase()==='table credit')
  const rows = [],
    seen = new Set()
  for (const [i, line] of lines.slice(start + 1).entries()) {
    let fields = [''],
      quote = false
    for (let j = 0; j < line.length; j++) {
      const c = line[j]
      if (c === '"') {
        if (quote && line[j + 1] === '"') {
          fields[fields.length - 1] += c
          j++
        } else quote = !quote
      } else if (c === sep && !quote) fields.push('')
      else fields[fields.length - 1] += c
    }
    let [table, name, email, plan, test] = fields.slice(offset).map((v) => v.trim())
    if (![table, name, email, plan, test].some(Boolean)) continue
    const amount = fields[creditIndex]?.trim() || ''
    requireThat(!amount || /^(?:[0-9]+|[0-9]{1,3}(?:[, \u00a0\u202f][0-9]{3})+)$/.test(amount), 'Table credit must be a non-negative whole rand amount for table '+table)
    const credit = amount ? Number(amount.replace(/[,\s]/g,'')) : null
    requireThat(credit===null || Number.isSafeInteger(credit),'Invalid table credit.')
    const error =
      'Check row ' +
      (start + i + 2) +
      '. Use a unique table, real name, email and valid package. Clear Test code.'
    requireThat(
      !quote &&
        /^\d{1,4}$/.test(table) &&
        +table > 0 &&
        name &&
        name.length < 90 &&
        !/^[=+@-]|[\x00-\x1f]/.test(name) &&
        /^[a-z0-9][a-z0-9.%_+-]*@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) &&
        email.length <= 254 &&
        !/@example\.(test|org|com|net)$|\.invalid$|\.test$/i.test(email) &&
        Object.hasOwn(packages, plan) &&
        !test,
      error,
    )
    table = String(+table).padStart(3, '0')
    requireThat(!seen.has(table), error)
    seen.add(table)
    rows.push({ table, name, email, plan, credit, code: randomBytes(10).toString('hex').toUpperCase() })
  }
  requireThat(rows.length, 'No guests found.')
  return rows
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077)
  const rows = parse(readFileSync(process.argv[2], 'utf8'))
  const s = open(file())
  s.tx(() => {
    requireThat(
      !s.guests().length,
      'Roster already loaded. This command only provisions a new event database.',
    )
    rows.forEach(s.add)
    writeFileSync(
      process.argv[3] || '.private/access.csv',
      'Table,Email,Access code\n' +
        rows.map((t) => ['VIP ' + t.table, t.email, 'MD-' + t.code].join(',')).join('\n') +
        '\n',
      { flag: 'wx', mode: 0o600 },
    )
  })
  console.log(rows.length + ' VIP tables provisioned. Keep the access file private.')
  s.db.close()
}
