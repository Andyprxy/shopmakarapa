import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { open, token } from '../server/store.js'
import { makeServer } from '../server/server.js'
import { parse } from '../tools/roster.mjs'
import { menu, byId, categories, bottles, totals } from '../assets/js/catalogue.js'
import { packages } from '../assets/js/config.js'
import { art } from '../assets/js/art.js'
import { service, balance, getLines } from '../assets/js/model.js'
import { samples, simulate, seed } from '../assets/js/preview.js'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const now = Date.parse('2026-12-28T13:00:00+02:00')
const cart = { brut: 1, 'djr-shot': 1 }
const req = (extra = {}) => ({ cart, key: token(), adult: true, expected: 2180, ...extra })
function fixture(t, path = ':memory:') {
  const s = open(path)
  t.after(() => s.db.close())
  samples.forEach(s.add)
  const call = (who, action, d, time = now) => s.tx(() => s.handle(who, action, d, time))
  const manage = (ref, status, data = {}) => call('desk', 'update', { ref, status, ...data })
  call('desk', 'toggle', { enabled: true })
  return { ...s, call, manage }
}
test('PDF price controls by section, all shots, accents and sizes', () => {
  assert.equal(menu.length, 56)
  assert.equal(byId.size, 56)
  const groups = [
    [2100, 2500, 4000, 2400, 4150, 3000, 9800, 12990, 14990],
    [1650, 2800, 4000, 9100, 30000],
    [1000, 40, 1400, 1850, 5500],
    [1100, 40, 1100, 40, 1800, 65, 2350, 80, 11990],
    [1200, 45, 800, 55, 1200, 900, 35],
    [50, 45, 125],
    [30, 30, 30, 30, 30, 30, 35, 35, 45, 35, 35, 180, 10],
    [45, 45, 45, 30, 30],
  ]
  assert.deepEqual(
    categories.map((c) => menu.filter((p) => p.category === c).map((p) => p.price)),
    groups,
  )
  assert.deepEqual(
    menu.filter((p) => p.unit === 'Shot · 25 ml').map((p) => p.id),
    [
      'jameson-shot',
      'ejb-shot',
      'ejr-shot',
      'djb-shot',
      'djr-shot',
      'ciroc-shot',
      'tanq-shot',
      'jager-shot',
    ],
  )
  assert.deepEqual(
    menu.filter((p) => p.unit.includes('1.5')).map((p) => p.id),
    ['nectar15', 'yellow15'],
  )
  assert.equal(byId.get('cero').alcohol, false)
  assert.equal(byId.get('paradis').name, 'Hennessy Paradis')
  menu.forEach((p) => assert.ok(!art(p).includes('undefined')))
  assert.equal(bottles(getLines({ brut: 2, corona: 1, 'djr-shot': 10, dash: 1 })), 2)
})
test('ten sample tables, private session, exact prepaid credit and SAST cutoff', (t) => {
  const { call } = fixture(t)
  assert.equal(samples.length, 10)
  assert.equal(new Set(samples.map((x) => x.code)).size, 10)
  assert.deepEqual(
    Object.values(packages).map((x) => [x.seats, x.ticket, x.credit]),
    [
      [6, 25000, 21500],
      [10, 50000, 44500],
      [6, 6000, 0],
      [10, 10000, 0],
    ],
  )
  for (const [date, allow] of [
    ['2026-12-27T21:59:59Z', false],
    ['2026-12-27T22:00:00Z', true],
    ['2026-12-28T21:59:59Z', true],
    ['2026-12-28T22:00:00Z', false],
  ])
    assert.equal(!service(true, Date.parse(date)), allow)
  assert.throws(() => call('001', 'place', req(), now - 86400000), /28 December/)
  assert.throws(() => call('009', 'place', req()), /credit/)
  assert.throws(() => call('001', 'place', req({ table: '002' })), /changed/)
  assert.throws(() => call('001', 'pause', { table: '001', paused: true }), /Staff/)
  assert.throws(() => call('001', 'place', req({ expected: 1 })), /Prices/)
  assert.throws(() => call('001', 'place', req({ adult: false })), /18/)
  for (const malformed of [[], {}, { brut: 0 }, { brut: 1.25 }, { brut: -1 }, { brut: '3' }, { fake: 1 }])
    assert.throws(() => call('001', 'place', req({ cart: malformed })))
  call('desk', 'pause', { table: '001', paused: true })
  assert.throws(() => call('001', 'place', req()), /desk/)
  call('desk', 'toggle', { enabled: false })
  assert.throws(() => call('002', 'place', req()), /paused/)
})
test('independent database connections cannot overdraw or duplicate a table debit', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'makarapa-test-'))
  const path = join(dir, 'event.sqlite')
  const s = fixture(t, path),
    other = open(path)
  t.after(() => other.db.close())
  const r = req({ cart: { brut: 10, corona: 10 }, expected: 21500 })
  const a = s.call('001', 'place', r)
  const submit = (d) => other.tx(() => other.handle('001', 'place', d, now))
  assert.deepEqual(submit(r), a)
  assert.throws(() => submit({ ...r, key: token() }), /credit/)
  assert.throws(() => submit({ ...r, cart: { brut: 1 } }), /already used/)
  assert.equal(other.orders().length, 1)
  assert.equal(balance(samples[0], other.orders()), 0)
  s.manage(a.ref, 'Cancelled', { reason: 'Unavailable' })
  assert.throws(() => s.manage(a.ref, 'Cancelled', { reason: 'Again' }), /changed/)
  assert.equal(balance(samples[0], other.orders()), 21500)
  assert.equal(totals(other.orders())[0].qty, 0)
  assert.equal(other.snapshot().data[0].values[0][6], 0)
  assert.match(other.claim('staff@example.test').jobs[0].payload.subject, /cancelled/)
})
test('PIN restricted to owner, pack check, age check and one handover', (t) => {
  const s = fixture(t),
    { ref } = s.call('001', 'place', req())
  const guest = s.call('001', 'session')
  const pin = guest.orders[0].pin
  assert.match(pin, /^\d{6}$/)
  assert.equal(guest.tables.length, 1)
  assert.equal(s.call('desk', 'session').orders[0].pin, undefined)
  assert.deepEqual(s.call('002', 'session').orders, [])
  assert.equal(s.snapshot().data[0].values[0][4], 1)
  assert.throws(() => s.manage(ref, 'Collected', { pin, adult: true }))
  s.manage(ref, 'Preparing')
  assert.throws(() => s.manage(ref, 'Ready', { packed: ['brut'] }))
  s.manage(ref, 'Ready', { packed: Object.keys(cart) })
  assert.throws(() => s.manage(ref, 'Collected', { pin: '000000', adult: true }), /code/)
  assert.throws(() => s.manage(ref, 'Collected', { pin }), /age/)
  s.manage(ref, 'Collected', { pin, adult: true })
  assert.throws(() => s.manage(ref, 'Collected', { pin, adult: true }))
  assert.throws(() => s.manage(ref, 'Cancelled', { reason: 'x' }))
  assert.equal(s.call('001', 'session').orders[0].pin, undefined)
  assert.deepEqual(s.claim('vip@example.test').jobs, [])
})
test('mail lease retry retains business key, rejects stale ack, accepts repeated ack, and suppresses old mail', (t) => {
  const s = fixture(t),
    from = 'vip@example.test'
  const { ref } = s.call('001', 'place', req())
  const initial = s.claim(from, now).jobs[0]
  assert.match(initial.payload.text, /R2,180/)
  assert.deepEqual(s.claim(from, now + 1).jobs, [])
  const retry = s.claim(from, now + 90001).jobs[0]
  assert.equal(retry.id, initial.id)
  assert.notEqual(retry.lease, initial.lease)
  assert.throws(() => s.ack({ ...initial, provider: 'stale' }))
  s.ack({ ...retry, provider: 'accepted' })
  s.ack({ ...retry, provider: 'accepted' })
  assert.equal(s.orders()[0].email, 'Sent')
  s.manage(ref, 'Preparing')
  s.manage(ref, 'Ready', { packed: Object.keys(cart) })
  const ready = s.claim(from, now + 95000).jobs[0]
  assert.match(ready.payload.subject, /Ready/)
  assert.ok(ready.payload.text.includes(s.orders()[0].pin))
  s.manage(ref, 'Cancelled', { reason: '<b>test</b>' })
  s.ack({ ...ready, provider: 'superseded' })
  const cancelled = s.claim(from, now + 97000).jobs[0]
  assert.match(cancelled.payload.html, /&lt;b&gt;/)
  assert.ok(!cancelled.payload.text.includes(s.orders()[0].pin))
  assert.equal(s.orders()[0].email, 'Queued')
})
test('workbook CSV import rejects repeats, samples and invalid packages and generates fresh unique codes', () => {
  const text =
    ',Table,Guest,Email,Package,Test code,Ticket paid\n,001,"Dube, K",k@guest.co.za,VIP6,,25000\n,002,A B,b@guest.co.za,VIP10,,50000'
  assert.equal(parse('x' + text)[0].table, '001')
  assert.equal(parse('""' + text)[0].table, '001')
  const rows = parse(text)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].name, 'Dube, K')
  assert.notEqual(rows[0].code, rows[1].code)
  for (const bad of [
    text.replace('002', '1'),
    text.replace('VIP6', 'VIP9'),
    text.replace('VIP6,,', 'VIP6,VIP-A7K4,'),
    text.replace('guest.co.za', 'example.test'),
  ])
    assert.throws(() => parse(bad))
  assert.equal(parse(text.replaceAll(',', ';'))[1].plan, 'VIP10')
})
test('static preview uses distinct references across guests', () => {
  const data = seed()
  const a = simulate(data, '001', false, 'place', req())
  const b = simulate(data, '002', false, 'place', req())
  assert.notEqual(a.ref, b.ref)
})
test('live HTTP refuses test assets, cross-origin actions, forged staff role and unauthenticated integrations', async (t) => {
  const s = fixture(t)
  const env = {
    PUBLIC_ORIGIN: 'https://vip.example.test',
    STAFF_SECRET: token(),
    AUTOMATION_SECRET: token(),
    MAIL_FROM: 'vip@example.test',
  }
  const server = makeServer(env, s)
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port
  const post = (action, data = {}, headers = {}) =>
    fetch(base + '/api/' + action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: env.PUBLIC_ORIGIN, ...headers },
      body: JSON.stringify(data),
    })
  assert.equal((await fetch(base + '/server/store.js')).status, 404)
  assert.equal((await fetch(base + '/assets/js/preview.js')).status, 404)
  assert.equal((await fetch(base + '/assets/local.js')).status, 404)
  assert.equal((await post('login', { code: 'bogus' })).status, 401)
  assert.equal(
    (await post('login', { code: samples[0].code }, { Origin: 'https://other.example.test' })).status,
    403,
  )
  assert.equal((await post('login', { staff: true, code: 'DESK-2026' })).status, 401)
  const res = await post('login', { code: samples[0].code })
  assert.equal(res.status, 200)
  const cookie = res.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly.*Secure/)
  const cookieValue = cookie.split(';')[0]
  assert.equal(
    (
      await post(
        'toggle',
        { staff: true, enabled: false },
        { Cookie: cookieValue.replace('__Host-vip', '__Host-desk') },
      )
    ).status,
    403,
  )
  assert.equal((await post('snapshot')).status, 401)
  assert.equal((await post('snapshot', {}, { 'X-Event-Key': env.AUTOMATION_SECRET })).status, 200)
  const headers = { Cookie: cookieValue }
  assert.equal((await (await post('session', {}, headers)).json()).tables.length, 1)
  await post('logout', {}, headers)
  assert.deepEqual(await (await post('session', {}, headers)).json(), { signed: false })
})
test('table credit replaces package credit, reaches zero and is restored once', t=>{
  const rows=parse('Table,Guest,Email,Package,Test code,Table credit\n011,Guest A,a@sample.co.za,VIP6,,"2,180"\n012,Guest B,b@sample.co.za,VIP10,,0')
  const s=fixture(t)
  rows.forEach(s.add)
  const a=s.guests('011')[0]
  assert.equal(balance(a,[]),2180)
  assert.equal(balance(s.guests('012')[0],[]),0)
  const {ref}=s.call('011','place',req())
  assert.equal(balance(a,s.orders()),0)
  assert.throws(()=>s.call('011','place',req()),/credit/)
  s.manage(ref,'Cancelled',{reason:'test'})
  assert.equal(balance(a,s.orders()),2180)
})
