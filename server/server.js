import { createServer } from 'node:http'
import { timingSafeEqual } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { digest, open, file, token } from './store.js'
import { requireThat } from '../assets/js/model.js'
import { staffCode } from '../assets/js/preview.js'
const same = (a, b) =>
  typeof a === 'string' &&
  typeof b === 'string' &&
  timingSafeEqual(Buffer.from(digest(a)), Buffer.from(digest(b)))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}
export function makeServer(env, store, preview = false) {
  if (!preview) {
    requireThat(
      /^https:\/\/[^/]+$/.test(env.PUBLIC_ORIGIN) &&
        new URL(env.PUBLIC_ORIGIN).origin === env.PUBLIC_ORIGIN,
      'Set PUBLIC_ORIGIN to the HTTPS origin without a trailing slash.',
    )
    requireThat(
      [env.STAFF_SECRET, env.AUTOMATION_SECRET].every((s) => s && s.length >= 32) &&
        env.STAFF_SECRET !== env.AUTOMATION_SECRET &&
        env.MAIL_FROM?.includes('@'),
      'Provide two distinct random secrets and MAIL_FROM.',
    )
    requireThat(store.guests().length, 'Provision the live roster before starting.')
  }
  const { sql, tx } = store
  const limits = new Map()
  function limit(req, kind, count) {
    const now = Date.now()
    if (limits.size > 500) for (const [k, v] of limits) if (v.end <= now) limits.delete(k)
    // When enabled the trusted reverse proxy MUST overwrite X-Real-IP.
    const id =
      kind + ':' + ((env.TRUST_PROXY === '1' && req.headers['x-real-ip']) || req.socket.remoteAddress)
    const v = limits.get(id)
    if (!v || v.end <= now) limits.set(id, { end: now + 60000, n: 1 })
    else requireThat(++v.n <= count, 'Too many attempts. Try again in one minute.', 429)
  }
  const assets = new Map()
  return createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    res.setHeader('Content-Type', 'application/json')
    try {
      const path = new URL(req.url, 'http://localhost').pathname
      if (req.method === 'GET' || req.method === 'HEAD') {
        if (path === '/health') return res.end('{"ok":true}')
        const name = path.endsWith('/') ? path + 'index.html' : path
        if (path === '/assets/runtime.js') {
          res.setHeader('Content-Type', types['.js'])
          return res.end(`window.mode='${preview ? 'test' : 'live'}'`)
        }
        if (/^\/(?:[a-z]+\/){1,2}$/.test(path + '/') && path !== '/') {
          res.writeHead(308, { Location: path + '/' })
          return res.end()
        }
        requireThat(
          /^\/(?:[a-z]+\/){0,2}index\.html$/.test(name) ||
            (/^\/assets\/(?:js\/|brand\/|fonts\/)?[a-z0-9.-]+$/.test(name) && types[extname(name)]),
          'Not found',
          404,
        )
        requireThat(
          preview || !['/assets/local.js', '/assets/js/preview.js'].includes(name),
          'Not found',
          404,
        )
        if (preview || !assets.has(name))
          assets.set(name, readFileSync(new URL('..' + name, import.meta.url)))
        res.setHeader('Content-Type', types[extname(name)])
        return res.end(assets.get(name))
      }
      requireThat(req.method === 'POST' && path.startsWith('/api/'), 'Not found', 404)
      const action = path.slice(5)
      const internal = ['claim', 'ack', 'snapshot'].includes(action)
      if (internal)
        requireThat(
          !preview && same(req.headers['x-event-key'], env.AUTOMATION_SECRET),
          'Unauthorized',
          401,
        )
      else {
        requireThat(
          req.headers['content-type']?.split(';')[0] === 'application/json' &&
            (preview || req.headers.origin === env.PUBLIC_ORIGIN),
          'Check the site address.',
          403,
        )
        if (action === 'login' || action === 'update' || action === 'place')
          limit(req, action, action === 'login' ? 20 : 120)
      }
      let data = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        data += chunk
        requireThat(data.length <= 16384, 'Request too large.', 413)
      }
      let d
      try {
        d = JSON.parse(data || '{}')
      } catch {
        requireThat(false)
      }
      requireThat(d && typeof d === 'object' && !Array.isArray(d))
      const staff = d.staff === true
      const cookie = (preview ? '' : '__Host-') + (staff ? 'desk' : 'vip')
      const sessionHash = digest(
        (req.headers.cookie || '')
          .split('; ')
          .find((c) => c.startsWith(cookie + '='))
          ?.split('=')[1] || '',
      )
      const setCookie = (value, age) =>
        res.setHeader(
          'Set-Cookie',
          `${cookie}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${preview ? '' : '; Secure'}`,
        )
      const response = tx(() => {
        if (action === 'claim') return store.claim(env.MAIL_FROM)
        if (action === 'ack') return store.ack(d)
        if (action === 'snapshot') return store.snapshot()
        const now = Date.now()
        if (action === 'login') {
          requireThat(typeof d.code === 'string')
          const code = d.code.trim()
          const id = staff
            ? same(code, preview ? staffCode : env.STAFF_SECRET)
              ? 'desk'
              : null
            : sql('SELECT id FROM guests WHERE hash=?').get(digest(code.toUpperCase().replace(/^MD-/, '')))
                ?.id
          requireThat(id, 'This code doesn’t match. Check it or ask the VIP desk.', 401)
          const secret = token(),
            age = staff ? 28800 : 57600
          sql('DELETE FROM sessions WHERE hash=? OR expires<=?').run(sessionHash, now)
          sql('INSERT INTO sessions VALUES(?,?,?)').run(digest(secret), id, now + age * 1000)
          setCookie(secret, age)
          return {}
        }
        if (action === 'logout') {
          sql('DELETE FROM sessions WHERE hash=?').run(sessionHash)
          setCookie('', 0)
          return {}
        }
        const who = sql('SELECT who FROM sessions WHERE hash=? AND expires>?').get(sessionHash, now)?.who
        requireThat(!who || staff === (who === 'desk'), 'Unauthorized', 403)
        return store.handle(who, action, d, now)
      })
      res.end(JSON.stringify(response))
    } catch (e) {
      const status = e.status || (e.code === 'ENOENT' ? 404 : 500)
      if (status === 500) console.error('Request error', e.code || e.name)
      res.writeHead(status)
      res.end(
        JSON.stringify({
          error: e.status
            ? e.message
            : status === 404
              ? 'Not found'
              : 'Please retry or check with the VIP desk.',
        }),
      )
    }
  })
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077)
  const preview = process.argv.includes('--test-mode')
  const store = open(preview ? '.private/test.sqlite' : file(), preview)
  makeServer(process.env, store, preview).listen(
    Number(process.env.PORT || 3000),
    process.env.HOST || '0.0.0.0',
    () => console.log('Makarapa Day VIP', preview ? 'TEST' : 'LIVE'),
  )
}
