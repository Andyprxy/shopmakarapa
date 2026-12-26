import { DatabaseSync } from 'node:sqlite'
import { randomBytes, randomInt, createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { service, place, update, visible, requireThat, message } from '../assets/js/model.js'
import { clock } from '../assets/js/config.js'
import { totals, bottles } from '../assets/js/catalogue.js'
import { seed, previewNow } from '../assets/js/preview.js'
export const digest = (s) => createHash('sha256').update(s).digest('hex')
export const token = () => randomBytes(32).toString('hex')
export const file = () => process.env.DB_FILE || '.private/event.sqlite'
export function open(path, preview = false) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY,preview INTEGER,enabled INTEGER);
    CREATE TABLE IF NOT EXISTS guests (id TEXT PRIMARY KEY,name TEXT,email TEXT,plan TEXT,hash TEXT UNIQUE,paused INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY,who TEXT,expires INTEGER);
    CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY,ref TEXT UNIQUE,guest TEXT REFERENCES guests(id),request TEXT,data TEXT,UNIQUE(guest,request));
    CREATE TABLE IF NOT EXISTS mail (id TEXT PRIMARY KEY,ref TEXT REFERENCES orders(ref),state TEXT,lease TEXT,until INTEGER,tries INTEGER,accepted TEXT,first INTEGER);
    CREATE TABLE IF NOT EXISTS audit (at INTEGER,actor TEXT,action TEXT,target TEXT,change TEXT);`)
  const sql = (s) => db.prepare(s)
  function tx(fn) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const res = fn()
      db.exec('COMMIT')
      return res
    } catch (e) {
      db.exec('ROLLBACK')
      throw e
    }
  }
  if (!db.prepare("PRAGMA table_info(guests)").all().some(c => c.name === 'credit'))
    db.exec("ALTER TABLE guests ADD COLUMN credit INTEGER CHECK (credit >= 0)")
  const add = (t) =>
    sql('INSERT INTO guests(id,name,email,plan,hash,credit) VALUES(?,?,?,?,?,?)').run(
      t.table,
      t.name,
      t.email,
      t.plan,
      digest(t.code), t.credit ?? null,
    )
  tx(() => {
    const existing = sql('SELECT * FROM settings').get()
    if (existing) requireThat(existing.preview === Number(preview), 'Wrong database mode.')
    else {
      sql('INSERT INTO settings VALUES(1,?,?)').run(+preview, +preview)
      if (preview) {
        const state = seed()
        state.tables.forEach(add)
        for (const o of state.orders)
          sql('INSERT INTO orders(ref,guest,request,data) VALUES(?,?,?,?)').run(
            o.ref,
            o.table,
            o.key,
            JSON.stringify(o),
          )
      }
    }
  })
  const guests = (id) =>
    sql(
      'SELECT id AS "table",name,email,plan,paused,credit FROM guests' +
        (id ? ' WHERE id=?' : '') +
        ' ORDER BY id',
    ).all(...(id ? [id] : []))
  const orders = (id) =>
    sql('SELECT data FROM orders' + (id ? ' WHERE guest=?' : '') + ' ORDER BY id DESC')
      .all(...(id ? [id] : []))
      .map((r) => JSON.parse(r.data))
  const read = (ref) => JSON.parse(sql('SELECT data FROM orders WHERE ref=?').get(ref)?.data || 'null')
  const save = (o) => sql('UPDATE orders SET data=? WHERE ref=?').run(JSON.stringify(o), o.ref)
  function enqueue(o) {
    // Superseded unsent messages must not invite guests back after pickup.
    if (o.status === 'Preparing') return
    sql("UPDATE mail SET state='superseded' WHERE ref=? AND state IN ('pending','failed')").run(o.ref)
    if (o.status === 'Collected') {
      if (o.email === 'Queued' || o.email === 'Attention') o.email = 'Closed'
    } else if (preview) o.email = 'Preview'
    else sql("INSERT INTO mail VALUES(?,?, 'pending',NULL,0,0,NULL,0)").run(o.ref + '-' + o.status, o.ref)
    save(o)
  }
  function handle(who, action, d, now = Date.now()) {
    const staff = who === 'desk',
      guest = staff ? null : who
    const enabled = !!sql('SELECT enabled FROM settings').get().enabled
    const closed = service(enabled, now, preview)
    if (action === 'session')
      return who
        ? {
            signed: true,
            enabled,
            closed,
            tables: guests(guest),
            orders: orders(guest).map((o) => visible(o, staff)),
            delayed: staff
              ? sql(
                  "SELECT count(*) n FROM mail m JOIN orders o ON m.ref=o.ref WHERE m.state='pending' AND json_extract(o.data, '$.events[#-1].at')<?",
                ).get(now - 120000).n
              : undefined,
          }
        : { signed: false }
    requireThat(who, 'Sign in again.', 401)
    const at = preview ? previewNow() : now
    const audit = (target, change) =>
      sql('INSERT INTO audit VALUES (?,?,?,?,?)').run(at, who, action, target, String(change))
    if (action === 'place') {
      requireThat(
        staff || !d.table || d.table === guest,
        'Your table has changed. Reload and check your order.',
        409,
      )
      const id = staff ? d.table : guest
      requireThat(typeof id === 'string' && id)
      const [table] = guests(id)
      requireThat(table, 'Check the VIP table.')
      const list = orders(id)
      const ref =
        'MD-' +
        String(sql('SELECT coalesce(max(id),0)+1 n FROM orders').get().n + (preview ? 20 : 0)).padStart(
          4,
          '0',
        )
      const o = place(
        table,
        list,
        d,
        closed,
        at,
        ref,
        String(randomInt(100000, 1000000)),
        staff ? 'VIP desk' : 'VIP',
      )
      if (list.includes(o)) return { ref: o.ref }
      sql('INSERT INTO orders(ref,guest,request,data) VALUES(?,?,?,?)').run(
        o.ref,
        o.table,
        o.key,
        JSON.stringify(o),
      )
      enqueue(o)
      audit(o.ref, o.total)
      return { ref: o.ref }
    }
    requireThat(staff, 'Staff access required.', 403)
    if (action === 'update') {
      requireThat(typeof d.ref === 'string')
      const o = update(read(d.ref), d, at)
      save(o)
      enqueue(o)
      audit(o.ref, d.status)
    } else if (action === 'toggle') {
      requireThat(typeof d.enabled === 'boolean')
      sql('UPDATE settings SET enabled=?').run(+d.enabled)
      audit('event', d.enabled)
    } else if (action === 'pause') {
      requireThat(typeof d.paused === 'boolean' && typeof d.table === 'string')
      requireThat(sql('UPDATE guests SET paused=? WHERE id=?').run(+d.paused, d.table).changes)
      audit(d.table, d.paused)
    } else requireThat(false, 'Unknown action.')
    return {}
  }
  function claim(from, now = Date.now()) {
    requireThat(!preview, 'Test mode cannot send email.', 403)
    const jobs = []
    for (const row of sql(
      "SELECT * FROM mail WHERE state='pending' AND until<=? ORDER BY rowid LIMIT 12",
    ).all(now)) {
      const o = read(row.ref)
      if (row.tries >= 8 || (row.first && now - row.first > 22 * 3600000)) {
        sql("UPDATE mail SET state='failed' WHERE id=?").run(row.id)
        o.email = 'Attention'
        save(o)
        continue
      }
      const lease = token()
      sql('UPDATE mail SET lease=?,until=?,tries=tries+1,first=? WHERE id=?').run(
        lease,
        now + Math.min(1800000, 90000 * 2 ** row.tries),
        row.first || now,
        row.id,
      )
      jobs.push({ id: row.id, lease, payload: { from, ...message(o, guests(o.table)[0]) } })
    }
    return { jobs }
  }
  function ack(d) {
    requireThat(
      [d.id, d.lease, d.provider].every((s) => typeof s === 'string' && s.length > 0 && s.length <= 150),
    )
    const job = sql('SELECT * FROM mail WHERE id=?').get(d.id)
    requireThat(job && job.lease === d.lease, 'Unknown or expired delivery.', 409)
    if (job.state === 'pending') {
      sql("UPDATE mail SET state='sent',accepted=? WHERE id=?").run(d.provider, job.id)
      const o = read(job.ref)
      o.email = 'Sent'
      save(o)
    }
    return { ok: true }
  }
  function snapshot() {
    const list = orders().reverse()
    const rows = list.map((o) => [
      o.ref,
      'VIP ' + o.table,
      clock(o.at),
      o.status,
      bottles(o.lines),
      o.total,
      o.status === 'Cancelled' ? 0 : o.total,
      o.by,
      o.email,
      clock(o.events.at(-1).at),
    ])
    const lines = list.flatMap((o) =>
      o.lines.map((l) => [
        o.ref,
        'VIP ' + o.table,
        o.status,
        l.id,
        l.name,
        l.unit,
        l.qty,
        l.price,
        o.status === 'Cancelled' ? 0 : l.qty * l.price,
      ]),
    )
    const products = totals(list).map((p) => [
      p.id,
      p.category,
      p.name,
      p.unit,
      p.price,
      p.qty,
      p.price * p.qty,
    ])
    // RAW writes prevent spreadsheet formula injection. IDs never disappear during an event.
    const data = [
      ['Orders', rows],
      ['Lines', lines],
      ['Products', products],
    ]
      .filter(([, v]) => v.length)
      .map(([sheet, values]) => ({ range: sheet + '!B7', values }))
    return { valueInputOption: 'RAW', data }
  }
  return { db, sql, tx, add, guests, orders, handle, claim, ack, snapshot }
}
