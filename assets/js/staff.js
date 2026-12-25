import {
  app,
  demo,
  $,
  $$,
  link,
  url,
  api,
  session,
  brand,
  ref,
  h,
  icon,
  money,
  page,
  stamp,
  norm,
  notify,
  failure,
  logout,
  go,
} from './ui.js'
import { art } from './art.js'
const section = page.split('/')[1],
  me = session.staff
const label = (s) => s[0].toUpperCase() + s.slice(1)
const name = (p) => (p.brand + ' ' + p.variant).trim()
const active = ['Submitted', 'Confirmed', 'Preparing', 'Ready']
const roles = ['management', 'finance', 'stock', 'bar']
let data,
  search = '',
  status = 'active',
  savedCsv = '',
  currentRequest = false
const btn = (text, action, attr = '', cls = 'secondary') =>
  `<button type="button" class="btn ${cls}" data-click="${action}" ${attr}>${text}</button>`
const input = (key, title, value = '', type = 'text', props = 'required') =>
  `<label>${title}<input type="${type}" name="${key}" value="${h(value)}" ${props}></label>`
const cash = (key, title, value = 0, negative = false) =>
  input(
    key,
    title,
    value / 100,
    'number',
    'required step=".01" ' + (negative ? '' : 'min="0"') + ' data-money',
  )
const check = (key, title, value) =>
  `<label class="check"><input type="checkbox" name="${key}" ${value ? 'checked' : ''}>${title}</label>`
function select(key, title, options, value) {
  return `<label>${title}<select name="${key}">${options
    .map((o) => {
      const [v, t] = Array.isArray(o) ? o : [o, label(o)]
      return `<option value="${h(v)}" ${value === v ? 'selected' : ''}>${h(t)}</option>`
    })
    .join('')}</select></label>`
}
const form = (action, id, fields, submit = 'Save', cls = '') =>
  `<form data-action="${action}" data-id="${id || ''}" class="fields ${cls}">${fields}<button type="submit" class="btn">${submit}</button><div class="all" role="alert"></div></form>`
const block = (key, title, body, opened = false) =>
  `<details class="card" id="${key}" ${opened ? 'open' : ''}><summary>${title}</summary><div class="stack">${body}</div></details>`
const find = (hint = 'Search') =>
  `<label class="input query">${icon('search')}<input id="query" type="search" placeholder="${hint}" aria-label="${hint}" value="${h(search)}"></label>`
const searchable = (q) => 'data-search="' + h(norm(q)) + '"'
const sum = (list, key) => list.reduce((n, x) => n + x[key], 0)
const metric = (k, v) => `<div class="card metric"><small>${k}</small><strong>${v}</strong></div>`
function overview() {
  const a = data.owners
  return `<div class="metrics">${metric('VIP tables', a.length)}${metric('Allocated', money(sum(a, 'allocation')))}${metric('Committed', money(sum(a, 'spent')))}${metric('Remaining', money(sum(a, 'available')))}${metric('Untouched', a.filter((x) => x.untouched).length)}${metric('Pending orders', data.pending)}${metric('Products short', data.stock.filter((x) => x.shortage > 0).length)}${metric('Units short', sum(data.stock, 'shortage'))}</div>
 <h2>Shortages</h2><div class="list">${
   data.stock
     .filter((x) => x.shortage)
     .map(
       (x) =>
         `<div class="spread"><span>${h(name(x))} · ${h(x.unit)}</span><b>${x.shortage} short</b></div>`,
     )
     .join('') || '<p>All outstanding quantities covered.</p>'
 }</div>
 <div class="toolbar"><h2>Table usage</h2>${find('Table or owner')}</div>
 <div class="list">${a.map((x) => `<div class="usage" ${searchable('VIP ' + x.number + ' ' + x.name)}><div><b>VIP ${h(x.number)} · ${h(x.name)}</b><small>${h(x.packageName)}</small></div><div><div class="bar"><i style="width:${x.allocation ? (x.spent / x.allocation) * 100 : 0}%"></i></div><small>${money(x.spent)} of ${money(x.allocation)}</small></div><b>${money(x.available)} left</b></div>`).join('')}</div>`
}
function ownerForm(o = {}) {
  return form(
    'owner',
    o.id,
    input('number', 'Table number', o.number, 'text', 'pattern="[0-9]{1,6}" required') +
      input('name', 'Registered name', o.name) +
      select(
        'package',
        'Package',
        data.packages.map((p) => [p.id, p.name]),
        o.package,
      ) +
      input('contact', 'Trusted contact', o.contact, 'text', '') +
      check('paid', 'Payment verified', o.paid) +
      check('verified', 'Contact verified', o.verified) +
      check('adult', 'Age 18+ checked', o.adult) +
      (o.id
        ? '<p class="all">Saving revokes the current code and sessions. Adjust the existing balance separately.</p>'
        : ''),
    o.id ? 'Save & revoke access' : 'Create owner',
  )
}
function accounts() {
  if (demo)
    return `<p>Sample accounts only. Owner verification, private codes and CSV imports require a connected backend.</p>${find('Table or owner')}<div class="list">${data.owners.map((o) => `<div ${searchable('VIP ' + o.number + ' ' + o.name)}>${block('owner' + o.id, `<span>VIP ${h(o.number)} · ${h(o.name)}<small>${h(o.packageName)}</small></span><b>${money(o.available)}</b>`, form('adjust', o.id, cash('amount', 'Sample change (R)', 0, true) + input('reason', 'Sample reason'), 'Adjust sample balance'))}</div>`).join('')}</div>`
  return (
    block('new', 'Add table owner', ownerForm()) +
    block(
      'import',
      'Import owners from CSV',
      `<p>Use international phone numbers or email addresses. Enter yes or no for each check. Verify payment and owner details first.</p>
 ${btn('Download template', 'template')}<input id="file" type="file" accept=".csv,text/csv" aria-label="Owners CSV"><div id="preview" class="stack"></div>`,
    ) +
    `<div class="toolbar">${find('Table, name or contact')}${btn('Select visible', 'select')}${btn('Issue / rotate selected', 'bulk')}</div>
 <p>New codes replace current codes and end active sessions. Share each code privately with its owner.</p>
 <div class="list">${data.owners
   .map(
     (
       o,
     ) => `<div class="holder" ${searchable('VIP ' + o.number + ' ' + o.name + ' ' + o.contact)}><label class="check"><input type="checkbox" aria-label="Select VIP ${h(o.number)}" data-owner="${o.id}"></label>
 ${block(
   'owner' + o.id,
   `<span>VIP ${h(o.number)} · ${h(o.name)}<small>${h(o.packageName)} · ${o.paid ? 'Paid' : 'Payment pending'} · ${o.issued ? 'Code active' : 'No code'}</small></span><b>${money(o.available)}</b>`,
   `<div class="toolbar">${btn('Issue / rotate code', 'issue', 'data-id="' + o.id + '"')}${btn('Revoke access', 'revoke', 'data-id="' + o.id + '"')}</div>
 <h3>Owner details</h3>${ownerForm(o)}
 <h3>Balance adjustment</h3><p>Allocation including adjustments · ${money(o.allocation)}</p>
 ${form('adjust', o.id, cash('amount', 'Signed change (R)', 0, true) + input('reason', 'Reason'), 'Apply adjustment')}`,
 )}
 </div>`,
   )
   .join('')}</div>`
  )
}
function packages() {
  const edit = (p = {}) =>
    form(
      'package',
      p.id,
      input('name', 'Name', p.name) +
        cash('price', 'Package price (R)', p.price) +
        cash('allowance', 'Drinks allowance (R)', p.allowance),
    )
  return (
    '<p>Allowances apply to new owners. Use an adjustment in Accounts to change an existing balance.</p>' +
    block('new', 'New package', edit()) +
    data.packages
      .map((p) =>
        block('pack' + p.id, h(p.name) + ' · ' + money(p.price) + ' / ' + money(p.allowance), edit(p)),
      )
      .join('')
  )
}
function menu() {
  const edit = (p = {}) =>
    form(
      'product',
      p.id,
      input('brand', 'Brand', p.brand) +
        input('variant', 'Variant', p.variant, 'text', '') +
        input('category', 'Category', p.category) +
        input('unit', 'Unit', p.unit) +
        cash('price', 'Price per unit (R)', p.price) +
        input('keywords', 'Search aliases', p.keywords, 'text', '') +
        (demo
          ? ''
          : input('photo', 'Photo filename', p.photo, 'text', 'placeholder="e.g. bottle.webp"')) +
        check('active', 'Available', p.active ?? 1) +
        check('featured', 'Featured', p.featured) +
        check('free', 'Alcohol-free', p.free),
    )
  return `<p>${demo ? 'Changes affect this preview only. All sample items use illustrations.' : 'Place approved images in assets/products and enter their filenames here.'}</p>${block('new', 'New product', edit())}${find('Search the catalogue')}<div class="list">${data.products.map((p) => `<div ${searchable(name(p) + ' ' + p.category + ' ' + p.keywords)}>${block('product' + p.id, `<span class="line">${art(p)}<span>${h(name(p))}<small>${h(p.category)} · ${h(p.unit)} · ${p.active ? 'Available' : 'Off menu'}</small></span></span><b>${money(p.price)}</b>`, edit(p))}</div>`).join('')}</div>`
}
function packing(o, prep) {
  return o.items
    .map(
      (i) => `<div class="spread pack">
 <label class="check"><input type="checkbox" data-order="${o.id}" data-product="${i.product}" ${i.packed_at ? 'checked' : ''} ${o.status === 'Preparing' && prep ? '' : 'disabled'}>
 <span>${i.qty} × ${h(i.name)}<small>${h(i.unit)} ${i.packed_at ? ' · ' + h(i.packed_by) + ' · ' + stamp(i.packed_at) : ''}</small></span></label>${prep ? '' : '<b>' + money(i.qty * i.price) + '</b>'}</div>`,
    )
    .join('')
}
function queue() {
  const prep = section === 'preparation',
    canAct = me.sections.includes('orders')
  let orders = [...data.orders]
  if (prep) orders.sort((a, b) => a.number.localeCompare(b.number))
  const stages = [...active, 'Delivered', 'Cancelled', 'Declined']
  return `<div class="toolbar no-print">${find('Table, reference, owner or status')}${select('status', 'Show', ['active', 'all', ...stages], status)}
 ${prep ? btn('Print packing sheets', 'print') : link('admin/preparation/', 'Packing lists', 'btn secondary')}</div>
 <div class="queue">${orders
   .map((o) => {
     const next = stages[stages.indexOf(o.status) + 1],
       current = active.includes(o.status)
     const ready = o.items.every((i) => i.packed_at)
     const advance =
       canAct && current
         ? `<div class="stack no-print">
 ${o.status === 'Preparing' && !ready ? (prep ? '<p>Check all packed items before marking ready.</p>' : link('admin/preparation/?id=' + o.id, 'Pack order ' + icon('next'), 'btn')) : form('progress', o.id, '<input type="hidden" name="status" value="' + next + '">' + (next === 'Delivered' && o.items.some((i) => i.alcohol) ? check('ageChecked', 'I verified age & service eligibility', false) : ''), 'Mark ' + next)}
 ${block('service' + o.id, 'Age & service', form('service', o.owner, check('adult', 'Age 18+ verified', o.adult) + check('service', 'Service enabled', o.service), 'Update service'))}
 ${block('cancel' + o.id, 'Cancel or decline', form('progress', o.id, select('status', 'Action', ['Cancelled', 'Declined']) + input('reason', 'Reason shown to owner'), 'Confirm & credit ' + money(o.total)))}</div>`
         : ''
     return `<article class="card stack" id="order${o.id}" data-status="${o.status}" ${searchable('VIP ' + o.number + ' ' + Number(o.number) + ' ' + ref(o.id) + ' ' + o.name + ' ' + o.status)}>
 <div class="spread"><h2>VIP ${h(o.number)}</h2><span class="tag">${o.status}</span></div>
 <div><b>${h(o.name)}</b><small>${ref(o.id)} · ${stamp(o.created)}</small></div>
 ${packing(o, prep)}
 ${prep ? '' : '<div class="spread"><b>Total</b><b>' + money(o.total) + '</b></div>'}
 ${!o.service ? '<p class="warning">Service paused</p>' : ''}
 ${!o.adult ? '<p class="warning">Age check needed</p>' : ''}
 ${advance}
 ${block('trail' + o.id, 'Status timeline', o.timeline.map((t) => `<p>${t.status} · ${h(t.actor)}<small>${stamp(t.time)} ${h(t.reason)}</small></p>`).join(''), !current)}
 </article>`
   })
   .join('')}</div><p id="none" hidden>No matching orders.</p>`
}
function inventory() {
  const buying = section === 'procurement'
  return `<div class="toolbar">${find('Product or unit')}${btn('Export CSV', 'stock')}${buying ? btn('Print', 'print') : ''}</div>
 <p>Quantities are in the listed units. Shortage is outstanding demand less stock on hand, with a minimum of zero.</p>
 <div class="list">${
   data.stock
     .filter((p) => !buying || p.required)
     .map(
       (p) => `<div class="inventory" ${searchable(name(p) + ' ' + p.unit)}>
 <div><b>${h(name(p))}</b><small>${h(p.unit)}</small></div>
 ${[
   ['stock', 'On hand'],
   ['reserved', 'Reserved'],
   ['required', 'Required'],
   ['shortage', 'Short'],
 ]
   .map(
     ([key, title]) =>
       `<div ${key === 'shortage' && p[key] ? 'class="short"' : ''}><small>${title}</small><b>${p[key]}</b></div>`,
   )
   .join('')}
 ${buying ? '' : form('stock', p.id, input('stock', 'New count', p.stock, 'number', 'required min="0"') + '<input type="hidden" name="previous" value="' + p.stock + '">', 'Save')}</div>`,
     )
     .join('') || '<p>No outstanding orders.</p>'
 }</div>`
}
function reports() {
  const net = sum(data.ledger, 'amount'),
    balance = sum(data.owners, 'available')
  const spending = sum(
    data.orders.filter((o) => !['Cancelled', 'Declined'].includes(o.status)),
    'total',
  )
  return `<div class="metrics">${metric('Ledger balance', money(net))}${metric('Table balances', money(balance))}${metric('Net orders', money(spending))}${metric('Discrepancy', money(Math.abs(net - balance) + Math.abs(spending - sum(data.owners, 'spent'))))}</div>
 <h2>Download CSV</h2><p>Financial columns use integer cents. Times are in UTC.</p>
 ${['balances', 'ledger', 'orders', 'items', 'stock'].map((k) => btn(label(k) + ' CSV', k)).join('')}`
}
function settings() {
  const e = data.event,
    i = data.integration,
    states = ['open', 'paused', 'closed']
  return (
    block(
      'event',
      'Event & ordering',
      form(
        'event',
        null,
        select(
          'phase',
          'Current phase',
          [
            ['preorders', 'Pre-orders'],
            ['service', 'Event day'],
          ],
          e.phase,
        ) +
          select('preorders', 'Pre-orders', states, e.preorders) +
          select('service', 'Event day', states, e.service) +
          check('strict', 'Strict stock for pre-orders', e.strict) +
          (demo
            ? ''
            : ['anniversary', 'theme', 'date', 'venue', 'location', 'support']
                .map((k) => input(k, label(k), e[k], k === 'date' ? 'date' : 'text'))
                .join('') + check('whatsapp', 'WhatsApp channel confirmed', e.whatsapp)),
        'Save event',
      ),
      true,
    ) +
    (demo
      ? ''
      : block(
          'team',
          'Staff access',
          form(
            'staff',
            null,
            input('name', 'New staff name') + select('role', 'Role', roles, 'bar'),
            'Create staff',
          ) +
            data.staff
              .map((a) =>
                a.id === me.id
                  ? '<p>' + h(a.name) + ' · Signed in</p>'
                  : form(
                      'staff',
                      a.id,
                      select('role', h(a.name), roles, a.role) +
                        check('enabled', 'Access enabled', a.enabled),
                      'Update access',
                    ),
              )
              .join(''),
        )) +
    block(
      'integration',
      'Integrations',
      `${demo ? '<p>Preview only. No requests are sent to n8n.</p>' : '<p>Backend · n8n</p><p>Verification · ' + (i.verification ? 'Configured' : 'Locked') + '</p>'}`,
    ) +
    block(
      'audit',
      'Audit log · latest 500',
      data.audit
        .map(
          (a) =>
            `<div><b>${h(a.actor)} · ${h(a.action)}</b><small>${stamp(a.time)}</small><p>${h(a.detail)}</p></div>`,
        )
        .join(''),
    )
  )
}
function filter() {
  let n = 0
  for (const el of $$('[data-search]')) {
    const state = el.dataset.status
    el.hidden =
      !el.dataset.search.includes(norm(search)) ||
      (!!state &&
        !(status === 'all' || status === state || (status === 'active' && active.includes(state))))
    if (!el.hidden) n++
  }
  if ($('#none')) $('#none').hidden = n > 0
}
function render() {
  const opened = $$('details[open]').map((d) => d.id),
    y = scrollY
  const body = {
    overview,
    accounts,
    packages,
    menu,
    orders: queue,
    preparation: queue,
    inventory,
    procurement: inventory,
    reports,
    settings,
  }[section]()
  app.innerHTML = `<div class="staff">
 <aside>${brand('admin/' + me.sections[0] + '/')}<nav>${me.sections.map((k) => link('admin/' + k + '/', label(k), section === k ? 'selected' : '')).join('')}</nav>
 ${select('destination', 'Section', me.sections, section)}
 <div><b>${h(me.name)}</b><small>${h(me.role)}</small></div><button data-click="logout">${icon('exit')} ${demo ? 'Exit' : 'Sign out'}</button></aside>
 <main class="stack">
 <div class="spread"><div><p class="eyebrow">${demo ? 'Staff preview' : 'Makarapa Day'}</p><h1>${label(section)}</h1></div>${btn(icon('history') + ' Refresh', 'refresh', '', 'secondary no-print')}</div>
 ${demo ? link('', 'Guest preview ' + icon('up', 16), 'plain start') : session.capabilities?.staffChanges === true ? '' : '<p class="warning">Read-only access. Changes are currently disabled.</p>'}
 <div id="issued" class="card stack" hidden></div>
 ${body}</main></div>`
  for (const key of opened) {
    const el = document.getElementById(key)
    if (el) el.open = true
  }
  $('aside select').onchange = (e) => go('admin/' + e.target.value + '/')
  if ($('#query'))
    $('#query').oninput = (e) => {
      search = e.target.value
      filter()
    }
  if ($('.toolbar select'))
    $('.toolbar select').onchange = (e) => {
      status = e.target.value
      filter()
    }
  filter()
  if (!demo && session.capabilities?.staffChanges !== true)
    for (const c of $$(
      'form input,form select,form button,[data-product],[data-owner],#file,[data-click=bulk],[data-click=select],[data-click=issue],[data-click=revoke]',
    ))
      c.disabled = true
  if ($('#file')) $('#file').onchange = preview
  window.scrollTo(0, y)
}
function csv(file, rows) {
  const cell = (v) => {
    const val = String(v ?? '')
    return (
      '"' +
      (typeof v === 'string' && /^[\s]*[=+\-@]/.test(val) ? "'" : '') +
      val.replaceAll('"', '""') +
      '"'
    )
  }
  const blob = new Blob(['\ufeff' + rows.map((row) => row.map(cell).join(',')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const a = document.createElement('a')
  a.download = file + '.csv'
  a.href = URL.createObjectURL(blob)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
function exportData(k) {
  let rows
  if (k === 'template')
    return csv(k, [['number', 'name', 'package', 'contact', 'verified', 'paid', 'adult']])
  if (k === 'stock') rows = data.stock.filter((x) => section !== 'procurement' || x.required)
  if (k === 'ledger') rows = data.ledger
  if (k === 'balances') rows = data.owners
  if (k === 'orders')
    rows = data.orders.map(({ timeline, items, ...o }) => ({ ...o, reference: ref(o.id) }))
  if (k === 'items')
    rows = data.orders.flatMap((o) =>
      o.items.map((i) => ({ ...i, number: o.number, status: o.status, total: i.qty * i.price })),
    )
  if (!rows?.length) return notify('No records to export.')
  const keys = Object.keys(rows[0])
  csv(k, [keys, ...rows.map((r) => keys.map((key) => r[key]))])
}
async function preview(e) {
  const box = $('#preview')
  box.textContent = ''
  try {
    savedCsv = await e.target.files[0].text()
    const { rows } = await api('manage', { action: 'import', csv: savedCsv })
    box.innerHTML =
      rows
        .map(
          (r) =>
            `<p>VIP ${h(r.number)} · ${h(r.name)} · ${h(r.packageName)} · ${h(r.contact)} · ${r.paid ? 'Paid' : 'Unpaid'} · ${r.verified ? 'Verified' : 'Unverified'} · ${r.adult ? '18+' : 'Age pending'}</p>`,
        )
        .join('') + btn('Import ' + rows.length + ' owners', 'commit')
  } catch (err) {
    box.textContent = failure(err)
  }
}
function secrets(result) {
  const box = $('#issued')
  box.hidden = false
  box.innerHTML =
    '<b>Shown once · deliver privately</b>' +
    (result.account
      ? `<p>${h(result.account.name)} · Password <code>${h(result.account.password)}</code></p><p>Authenticator setup key <code>${h(result.account.totp)}</code></p>`
      : result.issued
          .map(
            (c) => '<p>VIP ' + h(c.number) + ' · ' + h(c.name) + ' · <code>' + h(c.code) + '</code></p>',
          )
          .join('')) +
    btn('Dismiss', 'dismiss')
  box.scrollIntoView({ block: 'center' })
}
async function load() {
  const next = await api('dashboard', { page: section })
  data = next
  render()
}
async function save(fields) {
  if (currentRequest) throw Object.assign(Error('Please wait for the previous update.'), { status: 409 })
  currentRequest = true
  try {
    const result = await api('manage', fields)
    const issued = result.account || (result.issued && !fields.revoke)
    try {
      await load()
    } catch {
      notify('Saved. Refresh to see the update.')
    }
    if (issued) secrets(result)
    else notify('Saved')
  } finally {
    currentRequest = false
  }
}
export async function init() {
  if (!me.sections.includes(section)) {
    location.replace(url('admin/' + me.sections[0] + '/'))
    return
  }
  await load()
  const target = Number(new URLSearchParams(location.search).get('id'))
  if (target) $('#order' + target)?.scrollIntoView()
  app.addEventListener('submit', async (e) => {
    e.preventDefault()
    const f = e.target,
      fields = { action: f.dataset.action, id: Number(f.dataset.id) }
    for (const el of f.elements) {
      if (!el.name) continue
      let value = el.value.trim()
      if (el.type === 'checkbox') value = el.checked
      else if (el.hasAttribute('data-money')) value = Math.round(Number(value) * 100)
      else if (['stock', 'previous', 'package'].includes(el.name)) value = Number(value)
      fields[el.name] = value
    }
    try {
      await save(fields)
    } catch (e) {
      $('[role=alert]', f).textContent = failure(e)
    }
  })
  app.addEventListener('change', async (e) => {
    const c = e.target
    if (!c.dataset.order) return
    c.disabled = true
    try {
      await save({
        action: 'progress',
        status: 'pack',
        id: +c.dataset.order,
        product: +c.dataset.product,
        packed: c.checked,
      })
    } catch (e) {
      c.disabled = false
      c.checked = !c.checked
      notify(failure(e))
    }
  })
  app.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-click]')
    if (!b) return
    const { click: k, id } = b.dataset
    try {
      if (k === 'logout') await logout()
      else if (k === 'refresh') await load()
      else if (k === 'dismiss') {
        $('#issued').innerHTML = ''
        $('#issued').hidden = true
      } else if (k === 'select') {
        const boxes = $$('.holder:not([hidden]) [data-owner]'),
          on = boxes.some((x) => !x.checked)
        boxes.forEach((x) => (x.checked = on))
      } else if (k === 'commit') await save({ action: 'import', commit: true, csv: savedCsv })
      else if (['bulk', 'issue', 'revoke'].includes(k)) {
        const ids = id
          ? [+id]
          : $$('.holder:not([hidden]) [data-owner]:checked').map((x) => +x.dataset.owner)
        if (!ids.length) return notify('Select at least one owner.')
        const box = $('#issued')
        box.hidden = false
        box.innerHTML =
          '<b>' +
          (k === 'revoke' ? 'Revoke access for ' : 'Replace private codes for ') +
          ids.length +
          ' owner(s)?</b><p>Existing sessions will end immediately.</p>' +
          btn('Confirm', 'confirmed') +
          btn('Keep current access', 'dismiss')
        box.scrollIntoView({ block: 'center' })
        $('[data-click=confirmed]').onclick = () =>
          save({ action: 'codes', ids, revoke: k === 'revoke' }).catch((e) => notify(failure(e)))
      } else if (k === 'print') window.print()
      else if (k !== 'confirmed') exportData(k)
    } catch (e) {
      notify(failure(e))
    }
  })
  if (['overview', 'orders', 'preparation'].includes(section))
    setInterval(async () => {
      if (
        document.hidden ||
        currentRequest ||
        $('details[open]') ||
        $('input:focus,select:focus,input[name=ageChecked]:checked')
      )
        return
      try {
        const next = await api('dashboard', { page: section })
        if (
          !currentRequest &&
          JSON.stringify(next) !== JSON.stringify(data) &&
          !$('details[open],input:focus,select:focus,input[name=ageChecked]:checked')
        ) {
          data = next
          render()
        }
      } catch {}
    }, 10000)
}
