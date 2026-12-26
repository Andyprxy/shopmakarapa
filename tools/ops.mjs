import { open, file, digest } from '../server/store.js'
import { requireThat } from '../assets/js/model.js'
import { randomBytes } from 'node:crypto'
import { existsSync, writeFileSync } from 'node:fs'
import { backup } from 'node:sqlite'
process.umask(0o077)
const [command, target, out] = process.argv.slice(2)
requireThat(existsSync(file()), 'No live database at configured DB_FILE.')
const store = open(file())
const { db, sql, tx } = store
try {
  if (command === 'status') {
    console.table(sql('SELECT state, count(*) AS messages FROM mail GROUP BY state').all())
    console.table(
      sql(
        "SELECT id, state, tries, datetime(until/1000,'unixepoch') AS after_utc FROM mail WHERE state IN ('pending','failed')",
      ).all(),
    )
  } else if (command === 'backup') {
    requireThat(target && !existsSync(target), 'Pick a new backup path on an encrypted volume.')
    await backup(db, target)
    console.log('Saved a consistent database copy.')
  } else if (command === 'rotate') {
    requireThat(target && out, 'Supply the three-digit table ID and a new private output path.')
    tx(() => {
      const [guest] = store.guests(target)
      requireThat(guest, 'Check the table ID.')
      const code = randomBytes(10).toString('hex').toUpperCase()
      sql('UPDATE guests SET hash=? WHERE id=?').run(digest(code), target)
      sql('DELETE FROM sessions WHERE who=?').run(target)
      sql('INSERT INTO audit VALUES(?,?,?,?,?)').run(
        Date.now(),
        'operator',
        'rotate',
        target,
        'sessions revoked',
      )
      writeFileSync(
        out,
        'Table,Email,Access code\nVIP ' + guest.table + ',' + guest.email + ',MD-' + code + '\n',
        { flag: 'wx', mode: 0o600 },
      )
    })
    console.log('Previous access revoked. Private replacement file created.')
  } else if (command === 'retry') {
    requireThat(
      target && out === '--verified-unsent',
      'Check the provider for acceptance before retrying. Supply the job ID and --verified-unsent.',
    )
    tx(() => {
      const job = sql("SELECT * FROM mail WHERE id=? AND state='failed'").get(target)
      requireThat(job, 'Only failed mail can be retried.')
      requireThat(
        Date.now() - job.first < 22 * 3600000,
        'Retry window closed. Check the provider and assist the guest at the desk.',
      )
      sql("UPDATE mail SET state='pending',until=0,tries=0,lease=NULL WHERE id=?").run(target)
      sql("UPDATE orders SET data=json_set(data,'$.email','Queued') WHERE ref=?").run(job.ref)
      sql('INSERT INTO audit VALUES(?,?,?,?,?)').run(
        Date.now(),
        'operator',
        'retry',
        target,
        'verified unsent',
      )
    })
    console.log('Queued with the same provider idempotency key.')
  } else throw Error('Choose status, backup, rotate or retry.')
} finally {
  db.close()
}
