import { request } from './connection.js'
import { mode } from './config.js'
export const demo = mode === 'preview'
export const page = document.body.dataset.page,
  admin = page.startsWith('admin')
export const root = new URL('../../', import.meta.url)
const scope = 'makarapa:' + mode + ':' + root.pathname + ':'
export const storage = {
  getItem: (key) => sessionStorage.getItem(scope + key),
  setItem: (key, value) => sessionStorage.setItem(scope + key, value),
  removeItem: (key) => sessionStorage.removeItem(scope + key),
}
export const url = (path = '') => new URL(path, root).href
export const go = (path) => location.assign(url(path))
export const $ = (q, from = document) => from.querySelector(q)
export const $$ = (q, from = document) => [...from.querySelectorAll(q)]
export const app = $('#app')
export const h = (x) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
export const money = (v) =>
  (v < 0 ? '−' : '') +
  'R' +
  (Math.abs(v) / 100).toLocaleString('en-US', { minimumFractionDigits: v % 100 ? 2 : 0 })
export const ref = (id) => 'MD-' + String(id).padStart(4, '0')
export const local = (t, options) =>
  new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Johannesburg', ...options }).format(new Date(t))
export const date = (t) => local(t, { day: 'numeric', month: 'short', year: 'numeric' })
export const clock = (t) => local(t, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export const stamp = (t) => date(t) + ' · ' + clock(t) + ' SAST'
export const norm = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
export const paths = {
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  next: 'm9 6 6 6-6 6',
  up: 'M5 19 19 5M5 5h14v14',
  user: 'M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  lock: 'M5 10h14q1 0 1 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 1-2M8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
  eye: 'M2 12Q12 -4 22 12 12 28 2 12 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  hide: 'm3 3 18 18M9 5Q17 3 22 12l-3 4m-4 3Q8 21 2 12l3-4',
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6q-1.5.7-1.5 2.4m0 3h.01',
  phone: 'M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4C12 24 0 12 4 3Z',
  calendar:
    'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 10h18m-13 5h.01m4 0h.01m4 0h.01',
  pin: 'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  crown: 'm2 6 5 4 5-7 5 7 5-4-3 11H5Z M6 21h12',
  ticket: 'M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2',
  tab: 'M3 5h18v14H3ZM3 10h18M7 15h4',
  menu: 'M4 3h16L12 12ZM12 12v9m-5 0h10M7 7h10',
  basket: 'M2 10h20l-3 10H5ZM6 10l5-7m7 7-5-7m-3 11v2m4-2v2',
  history: 'M3 10a9 9 0 1 1 1 7M3 4v6h6m3-3v6l4 2',
  search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  check: 'm4 13 5 5L20 6',
  close: 'm6 6 12 12M6 18 18 6',
  water: 'M12 2S5 10 5 15a7 7 0 0 0 14 0C19 10 12 2 12 2Z',
  exit: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
}
export const icon = (id, size = 20) =>
  `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
export const link = (to, content, cls = 'plain') => `<a href="${url(to)}" class="${cls}">${content}</a>`
export const brand = (path = '') =>
  link(
    path,
    `<img src="${url('assets/brand/mark.svg')}" width="56" height="48" alt="Makarapa Day"><span>${demo ? 'VIP PREVIEW' : 'VIP PORTAL'}</span>`,
    'brand',
  )
export const session = {}
export async function api(action, data = {}) {
  try {
    return await request(action, admin, data, session)
  } catch (e) {
    if (e.status === 401 && !['session', 'login', 'verify'].includes(action))
      location.replace(url(admin ? 'admin/' : ''))
    throw e
  }
}
let timer
export function notify(text, undo) {
  const el = $('#notice')
  clearTimeout(timer)
  el.textContent = text
  if (undo) {
    const b = document.createElement('button')
    b.textContent = 'Undo'
    b.onclick = () => {
      el.textContent = ''
      undo()
    }
    el.append(b)
  }
  timer = setTimeout(() => (el.textContent = ''), undo ? 15000 : 6500)
}
export const failure = (e) =>
  e.status ? e.message : 'Connection interrupted. Check your connection and try again.'
export async function logout() {
  await api('logout')
  for (const item of ['md-verify', 'md-checking', 'md-menu']) storage.removeItem(item)
  location.replace(url(admin ? 'admin/' : ''))
}
export function support(event, order = '') {
  const phone = h(event.support),
    digits = phone.replace(/\D/g, '')
  return (
    `<a class="btn secondary" href="tel:+${digits}">${icon('phone')} ${phone}</a>` +
    (event.whatsapp
      ? `<a class="btn secondary" rel="noreferrer" href="https://wa.me/${digits}?text=${encodeURIComponent('Help with Makarapa Day VIP ' + order)}">WhatsApp the team ${icon('up')}</a>`
      : '')
  )
}
export function showCode() {
  const btn = $('#reveal'),
    input = $('#code')
  if (btn)
    btn.onclick = () => {
      input.type = input.type === 'password' ? 'text' : 'password'
      btn.innerHTML = icon(input.type === 'text' ? 'hide' : 'eye')
      btn.setAttribute('aria-label', input.type === 'text' ? 'Hide code' : 'Show code')
    }
}
export function onForm(form, fn) {
  form.onsubmit = async (e) => {
    e.preventDefault()
    const btn = $('button[type=submit]', form),
      error = $('[role=alert]', form)
    if (btn.disabled) return
    error.textContent = ''
    btn.disabled = true
    try {
      await fn(Object.fromEntries(new FormData(form)))
    } catch (e) {
      error.textContent = failure(e)
    } finally {
      btn.disabled = false
    }
  }
}
export const otpField =
  '<label>Verification code<input name="otp" inputmode="numeric" pattern="[0-9]{6}" autocomplete="one-time-code" placeholder="6-digit code" required></label>'
