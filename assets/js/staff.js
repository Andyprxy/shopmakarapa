import {
  app,
  $,
  $$,
  url,
  page,
  h,
  api,
  session,
  icon,
  money,
  ref,
  date,
  clock,
  stamp,
  norm,
  notify,
  failure,
} from './ui.js'
import { active, name, steps } from './preview.js'
import { art } from './art.js'

const section = page.split('/')[1]
const titles = { overview: 'Overview', orders: 'Orders', tabs: 'Tabs', inventory: 'Inventory' }
const labels = ['Under 30%', '30–69%', '70–99%', 'Fully used']
const stockLabels = ['In stock', 'Low stock', 'Sold out']
const params = new URLSearchParams(location.search)
const filters = {
  search: '',
  category: '',
  level: params.get('level') || '',
  pkg: '',
  table: '',
  status: 'Open',
}
const view = { period: 24 }
let data,
  modal,
  busy = false,
  draft,
  stockRows = []
const sum = (list, key) => list.reduce((a, v) => a + v[key], 0)
const usage = (u) => (u.allocation ? u.spent / u.allocation : 0)
const band = (u) => (usage(u) >= 1 ? 3 : usage(u) >= 0.7 ? 2 : usage(u) >= 0.3 ? 1 : 0)
const level = (p) => (!p.left ? 2 : p.left <= 5 ? 1 : 0)
const badge = (status) => `<span class="badge ${status.split(' ')[0].toLowerCase()}">${h(status)}</span>`
const product = (id) => data.stock.find((p) => p.id === id)
const user = (id) => data.owners.find((u) => u.id === id)
const isOpen = () => data.event[data.event.phase] === 'open'
const match = (terms, text) =>
  norm(terms)
    .split(/\s+/)
    .every((word) => norm(text).includes(word))
const options = (list, selected) =>
  list
    .map(
      ([value, label]) =>
        `<option value="${h(value)}" ${String(selected) === String(value) ? 'selected' : ''}>${h(label)}</option>`,
    )
    .join('')
const tableChoices = () => data.owners.map((u) => [u.id, 'VIP ' + u.number + ' · ' + u.name])
const categories = () => [...new Set(data.stock.map((p) => p.category))].sort().map((c) => [c, c])
const link = (to, label, cls = 'text-btn') =>
  `<a class="${cls}" href="${url('admin/' + to)}">${label}</a>`
const btn = (action, label, id = '', cls = 'text-btn', attr = '') =>
  `<button type="button" data-act="${action}" data-id="${id}" class="${cls}" ${attr}>${label}</button>`
const search = (id, label, placeholder, value = '') =>
  `<label class="finder">${label}<span>${icon('search', 18)}<input id="${id}" type="search" value="${h(value)}" placeholder="${placeholder}" autocomplete="off"></span></label>`
const searchField = (placeholder) => search('lookup', 'Search', placeholder, filters.search)
const select = (id, label, choices, selected = filters[id]) =>
  `<label>${label}<select id="${id}">${options(choices, selected)}</select></label>`
const stats = (rows) =>
  `<div class="stats">${rows.map(([k, v]) => `<div>${k}<b>${v}</b></div>`).join('')}</div>`
const blanks = (n, text) => `<tr><td class="empty" colspan="${n}">${text}</td></tr>`
const actions = () => btn('manual', icon('plus', 18) + ' New order', '', 'primary')
const heading = (extra = '') => `<div class="topline">
  <div><p class="kicker">Makarapa Day / VIP desk</p><h1>${titles[section]}</h1></div>
  <div class="tools">${extra}</div>
</div>`
const toolbar = (fields) => `<div class="toolbar">${fields}${btn('clear', 'Clear filters')}</div>`
const avatar = (u) =>
  `<span class="avatar color-${u.id % 5}">${h(
    u.name
      .split(' ')
      .map((x) => x[0])
      .join(''),
  )}</span>`
const client = (u) =>
  `<div class="client">${avatar(u)}<div><b>${h(u.name)}</b><small>${u.untouched ? 'Unused' : u.available ? 'Active' : 'Fully used'}${u.service ? '' : ' · Paused'}</small></div></div>`
const statusButton = () =>
  btn(
    'service',
    `<i class="led ${isOpen() ? '' : 'off'}"></i>${data.event.phase === 'preorders' ? 'Pre-orders' : 'Event day'} ${data.event[data.event.phase]} ${icon('down', 16)}`,
    '',
    'outline',
  )
function frame() {
  app.innerHTML = `<header class="adminbar"><div>
    <a class="logotype" href="${url('admin/overview/')}"><img src="${url('assets/brand/mark.svg')}" alt="MD"><span>Makarapa Day<small>VIP ADMIN</small></span></a>
    <nav aria-label="Admin">${Object.entries(titles)
      .map(
        ([key, title]) =>
          `<a href="${url('admin/' + key + '/')}" ${section === key ? 'aria-current="page"' : ''}>${icon(key, 19)} ${title} ${key === 'orders' ? '<span id="pending">' + data.pending + '</span>' : ''}</a>`,
      )
      .join('')}</nav>
    <a class="guestlink" href="${url(session.signed ? 'vip/' : '')}">Guest view ${icon('up', 17)}</a>
  </div></header>
  <main class="desk" id="desk"></main>
  <footer class="desk-footer">Demo data · Saved in this browser · South African time</footer>
  <dialog aria-labelledby="dialogtitle" id="modal"></dialog>`
  modal = $('#modal')
  modal.addEventListener('close', () => {
    draft = null
    refresh()
  })
}
function render() {
  $('#pending').textContent = data.pending
  $('#desk').innerHTML = { overview, orders, tabs, inventory }[section]()
  if (section !== 'overview') list()
  else bindChart()
}
function list() {
  $('#listing').innerHTML = { orders: orderList, tabs: tabList, inventory: inventoryList }[section]()
}

// OVERVIEW
function overview() {
  const { owners, orders, pending, stock } = data
  const allocated = sum(owners, 'allocation'),
    used = sum(owners, 'spent')
  const unused = owners.filter((u) => u.untouched).length
  const shipped = orders.filter((o) => o.status === 'Delivered').length
  const need = stock.filter((p) => level(p)).sort((a, b) => a.left - b.left)
  const kpis = [
    ['tab', 'Allocated tabs', money(allocated), owners.length + ' VIP tables', 'tabs/'],
    ['graph', 'Total spent', money(used), 'Across ' + (owners.length - unused) + ' tables', 'tabs/'],
    ['tabs', 'Balance left', money(allocated - used), unused + ' unused tabs', 'tabs/'],
    [
      'orders',
      'Open orders',
      pending,
      orders.filter((o) => o.status === 'Submitted').length + ' awaiting confirmation',
      'orders/',
    ],
  ]
  return `${heading(statusButton() + actions())}
    <div class="metrics">${kpis.map(([ic, title, v, detail, to]) => link(to, `<div><span>${title}</span><strong>${v}</strong><small>${detail}</small></div><i>${icon(ic, 21)}</i>`, 'panel kpi')).join('')}</div>
    <div class="overview-grid">
      <section class="panel spend">
        <div class="panelhead"><h2>Tab spending</h2>
        <select id="period" aria-label="Spending period">${options(
          [
            [24, 'Last 24 hours'],
            [168, 'Last 7 days'],
          ],
          view.period,
        )}</select></div>
        <div id="chart"></div>
      </section>
      <section class="panel rings"><div class="panelhead"><h2>Event progress</h2></div>
      ${[
        [used, allocated, 'Tab usage', money(used) + ' of ' + money(allocated), '#2166df'],
        [
          owners.length - unused,
          owners.length,
          'Tables with orders',
          owners.length - unused + ' of ' + owners.length + ' tables',
          '#049e88',
        ],
        [
          shipped,
          shipped + pending,
          'Orders delivered',
          shipped + ' of ' + (shipped + pending) + ' orders',
          '#8a61d7',
        ],
      ]
        .map(([n, max, title, sub, color]) => {
          const pc = max ? (n * 100) / max : 0
          return `<div class="ringrow"><div class="ring" style="--value:${pc}%;--hue:${color}"><b>${Math.round(pc)}%</b></div><div><b>${title}</b><small>${sub}</small></div></div>`
        })
        .join('')}</section>
      <section class="panel"><div class="panelhead"><h2>Open orders</h2>${link('orders/', 'View orders ' + icon('next', 16))}</div>
      ${
        orders
          .filter(active)
          .slice(0, 4)
          .map(
            (o) => `<button data-act="order" data-id="${o.id}" class="recent">${avatar(user(o.owner))}
        <span><b>${h(o.name)}</b><small>VIP ${o.number} · ${ref(o.id)} · ${clock(o.created)}</small></span>${badge(o.status)}<b>${money(o.total)}</b>${icon('next', 16)}</button>`,
          )
          .join('') || '<p class="empty">All orders processed.</p>'
      }</section>
      <section class="panel alerts"><div class="panelhead"><h2>Stock alerts</h2>${link('inventory/?level=alerts', 'View all (' + need.length + ') ' + icon('next', 16))}</div>
      ${
        need
          .slice(0, 4)
          .map(
            (p) =>
              `<button class="recent" data-act="stock" data-id="${p.id}">${art(p)}<span><b>${h(name(p))}</b><small>${h(p.unit)}</small></span>${badge(p.left ? p.left + ' left' : 'Sold out')}</button>`,
          )
          .join('') || '<p class="empty">All products in stock.</p>'
      }</section>
    </div>`
}
function bindChart() {
  const days = view.period === 168
  const n = days ? 7 : 12,
    end = Date.now(),
    dt = (view.period * 3600000) / n
  const start = end - dt * n
  const totals = Array(n + 1).fill(0)
  for (const o of data.orders) {
    if (!active(o) && o.status !== 'Delivered') continue
    const time = Date.parse(o.created)
    if (time >= start && time <= end) totals[Math.max(1, Math.ceil((time - start) / dt))] += o.total
  }
  for (let i = 1; i <= n; i++) totals[i] += totals[i - 1]
  const high = Math.max(40000, Math.ceil(totals[n] / 4000000) * 4000000)
  const label = (i) => (days ? date(start + dt * i).slice(0, 6) : clock(start + dt * i))
  const points = totals.map((v, i) => [(i * 100) / n, 100 - (v * 100) / high])
  const trace = points.map(([x, y]) => x + ',' + y).join(' ')
  const moneyShort = (v) => (v >= 100000 ? 'R' + v / 100000 + 'k' : money(v))
  $('#chart').innerHTML =
    `<div class="chart-summary"><b>${money(totals[n])}</b><span>Cumulative spend</span></div>
    <div class="plot">
    ${[0, 1, 2, 3, 4].map((i) => `<div class="tick" style="bottom:${25 * i}%"><span>${moneyShort((high * i) / 4)}</span></div>`).join('')}
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs><linearGradient x1="0" x2="0" y1="0" y2="1" id="blue"><stop stop-color="#307bea" stop-opacity=".27"/><stop offset="1" stop-color="#b6dbfc" stop-opacity=".08"/></linearGradient></defs>
      <polygon points="0,100 ${trace} 100,100" fill="url(#blue)"/>
      <polyline points="${trace}" fill="none" stroke="#1e68dd" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
    </svg>
    ${points
      .map(
        (
          [x, y],
          i,
        ) => `<button class="point" style="left:${x}%;top:${y}%" aria-label="${label(i)} · ${money(totals[i])}"><span>${label(i)} · ${money(totals[i])}</span></button>
      ${!days && i % 2 ? '' : `<small class="xlab ${(days ? ![0, 2, 4, 7].includes(i) : i % 4) ? 'skip' : ''}" style="left:${x}%">${label(i)}</small>`}`,
      )
      .join('')}
    </div>`
}

// TABS
function tabs() {
  return (
    heading(actions()) +
    `<div class="panel">
  ${toolbar(
    select('pkg', 'Package', [['', 'All packages'], ...data.packages.map((p) => [p.id, p.name])]) +
      select('table', 'Table', [['', 'All tables'], ...tableChoices()]) +
      select('level', 'Tab progress', [
        ['', 'All usage'],
        ['unused', 'Unused'],
        ...labels.map((s, i) => [i, s]),
      ]) +
      searchField('Client or table'),
  )}
  <div id="listing"></div></div>`
  )
}
function progress(u) {
  return `<div class="progress band${band(u)}">
    <div><b>${money(u.spent)} spent</b><b>${+(100 * usage(u)).toFixed(1)}%</b></div>
    <div class="track"><i style="width:${usage(u) * 100}%"></i></div>
    <div><small>${money(u.available)} left</small><small>${money(u.allocation)} total</small></div>
  </div>`
}
function tabList() {
  const rows = data.owners.filter(
    (u) =>
      (!filters.pkg || u.package === +filters.pkg) &&
      (!filters.table || u.id === +filters.table) &&
      (!filters.level || (filters.level === 'unused' ? u.untouched : band(u) === +filters.level)) &&
      match(
        filters.search,
        [
          u.name,
          'VIP ' + u.number,
          u.packageName,
          ...data.orders.filter((o) => o.owner === u.id).map((o) => ref(o.id)),
        ].join(' '),
      ),
  )
  return `${stats([
    ['Tables', rows.length],
    ['Unused', rows.filter((u) => u.untouched).length],
    ['Allocated', money(sum(rows, 'allocation'))],
    ['Total spent', money(sum(rows, 'spent'))],
    ['Balance left', money(sum(rows, 'available'))],
  ])}
    <div class="keys">${labels.map((label, i) => `<span class="band${i}"><i></i>${label}</span>`).join('')}</div>
    <table class="tabgrid"><thead><tr><th>Client</th><th>Table</th><th>Last order</th><th>Tab progress</th><th>Actions</th></tr></thead>
    <tbody>${
      rows
        .map((u) => {
          const last = data.orders.find((o) => o.owner === u.id)
          return `<tr>
        <td>${client(u)}</td>
        <td><b>VIP ${u.number}</b><small>${u.packageName}</small></td>
        <td>${last ? `<b>${money(last.total)}${!active(last) && last.status !== 'Delivered' ? ' · credited' : ''}</b><small>${date(last.created)} · ${clock(last.created)}</small>` : '<small>No orders yet</small>'}</td>
        <td>${progress(u)}</td>
        <td><div class="rowtools">${btn('manual', icon('plus', 15) + ' Place order', u.id, 'text-btn', u.available && u.service && isOpen() ? '' : 'disabled')}
        ${btn('history', icon('history', 15) + ' History', u.id)}</div></td>
      </tr>`
        })
        .join('') || blanks(5, 'No matching tables. Clear filters to see all clients.')
    }</tbody></table>`
}

// ORDERS
function orders() {
  return (
    heading(statusButton() + actions()) +
    `<div class="panel queue">
    ${toolbar(
      searchField('Name, table, order or drink') +
        select(
          'status',
          'Status',
          ['Open', ...steps, 'Cancelled', 'Declined', 'All'].map((x) => [
            x,
            x === 'Open' ? 'Open orders' : x === 'All' ? 'All orders' : x,
          ]),
        ) +
        select('table', 'Table', [['', 'All tables'], ...tableChoices()]),
    )}
    <div id="listing"></div></div>`
  )
}
function orderList() {
  const matching = data.orders.filter(
    (o) =>
      (!filters.table || o.owner === +filters.table) &&
      match(
        filters.search,
        [o.name, 'VIP ' + o.number, ref(o.id), o.source, ...o.items.map((i) => i.name)].join(' '),
      ),
  )
  const byStatus = (s) =>
    matching.filter((o) => (s === 'Open' ? active(o) : s === 'All' || o.status === s))
  const rows = byStatus(filters.status)
  return `<div class="queue-tabs">${['Open', ...steps].map((s) => btn('status', s + ' <b>' + byStatus(s).length + '</b>', s, filters.status === s ? 'picked' : '')).join('')}</div>
   <table class="ordergrid"><thead><tr><th>Order</th><th>Table / Client</th><th>Items</th><th>Total</th><th>Status</th><th>Action</th></tr></thead>
    <tbody>${
      rows
        .map(
          (o) => `<tr>
      <td><b>${ref(o.id)}</b><small>${date(o.created)} · ${clock(o.created)}</small></td>
      <td><b>VIP ${o.number}</b><small>${h(o.name)}${o.source === 'Staff' ? ' · Staff order' : ''}</small></td>
      <td>${o.items.map((i) => `<div class="item-summary">${i.qty} × ${h(i.name)} <small>${h(i.unit)}</small></div>`).join('')}</td>
      <td><b>${money(o.total)}</b></td><td>${badge(o.status)}</td>
      <td>${btn('order', { Submitted: 'Review', Confirmed: 'Prepare', Preparing: 'Pack', Ready: 'Deliver' }[o.status] || 'Details', o.id, 'outline')}</td>
    </tr>`,
        )
        .join('') || blanks(6, 'No orders match this view.')
    }</tbody></table>`
}
function receiptLines(o) {
  return `<div class="bill">${o.items.map((i) => `<div><div><b>${i.qty} × ${h(i.name)}</b><small>${h(i.unit)} · ${money(i.price)} each</small></div><b>${money(i.price * i.qty)}</b></div>`).join('')}
  <div><b>Order total</b><b>${money(o.total)}</b></div>
  <div>Balance before <b>${money(o.previous)}</b></div>
  <div>Balance after <b>${money(o.previous - o.total)}</b></div>
  ${['Cancelled', 'Declined'].includes(o.status) ? `<div>Credit returned <b>${money(o.total)}</b></div>` : ''}</div>`
}
function historyModal(id) {
  const u = user(id)
  const rows = data.orders.filter((o) => o.owner === id)
  show(
    'Tab history',
    `<div class="spread"><div>${client(u)}</div><b>VIP ${u.number}</b></div>
    ${progress(u)}
    <div class="tools">${btn('manual', icon('plus', 17) + ' Place order', id, 'primary', isOpen() && u.available && u.service ? '' : 'disabled')}
    ${btn('hold', u.service ? 'Pause table' : 'Resume table', id, 'outline')}</div>
    ${
      rows
        .map(
          (o) => `<article class="historycard">
      <div class="spread"><b>${ref(o.id)} · ${money(o.total)}</b>${badge(o.status)}</div>
      <small>${stamp(o.created)} · ${o.source}</small>
      ${receiptLines(o)}
      ${btn('order', 'View order ' + icon('next', 16), o.id)}
    </article>`,
        )
        .join('') || '<p>No orders for this table yet.</p>'
    }`,
  )
}
function orderModal(id) {
  const o = data.orders.find((o) => o.id === id)
  const packing = o.status === 'Preparing'
  const age = o.status === 'Ready' && o.items.some((i) => i.alcohol)
  const next = steps[steps.indexOf(o.status) + 1]
  const forward = {
    Submitted: 'Confirm order',
    Confirmed: 'Start preparing',
    Preparing: 'Mark ready',
    Ready: 'Mark delivered',
  }[o.status]
  show(
    'Order ' + ref(o.id),
    `<div class="spread"><div><h3>VIP ${o.number} · ${h(o.name)}</h3><small>${stamp(o.created)} · ${o.source}</small></div>${badge(o.status)}</div>
    ${receiptLines(o)}
    ${
      active(o)
        ? `
    ${packing ? `<section class="packing"><h3>Packing list</h3>${o.items.map((i) => `<label class="check"><input data-pack="${i.product}" data-order="${id}" type="checkbox" ${i.packed_at ? 'checked' : ''}> ${i.qty} × ${h(i.name)} · ${h(i.unit)}</label>`).join('')}</section>` : ''}
    ${age ? '<label class="check"><input type="checkbox" id="age"> I verified the recipient is 18 or older</label>' : ''}
    ${!o.service ? '<p>Table service is paused. Resume it in Tabs → History.</p>' : ''}
    <div class="workflow">${btn('advance', forward + ' ' + icon('arrow', 17), id, 'primary', `data-next="${next}" ${!o.service || age || (packing && o.items.some((i) => !i.packed_at)) ? 'disabled' : ''}`)}
    ${btn('cancel', o.status === 'Submitted' ? 'Decline / cancel' : 'Cancel order', id, 'danger')}</div>`
        : ''
    }
    <div class="timeline"><h3>Order history</h3>${o.timeline.map((t) => `<div>${icon('check', 17)}<span>${h(t.status)}${t.reason ? ' · ' + h(t.reason) : ''}<small>${stamp(t.time)} · ${h(t.actor)}</small></span></div>`).join('')}</div>
    ${btn('history', 'All orders for VIP ' + o.number + ' ' + icon('next', 16), o.owner)}`,
  )
}
function cancelModal(id) {
  const o = data.orders.find((o) => o.id === id)
  show(
    'Return ' + money(o.total) + ' to VIP ' + o.number + '?',
    `<p>Closing ${ref(id)} restores the tab balance and releases the reserved stock.</p>
    ${select('decision', 'Action', [
      ['Cancelled', 'Cancel order'],
      ['Declined', 'Decline service'],
    ])}
    <label>Reason<input id="reason" required maxlength="200" placeholder="Visible on the guest receipt"></label>
    <div class="tools">${btn('order', 'Back', id, 'outline')}${btn('return', 'Confirm credit', id, 'primary')}</div>`,
  )
}

// INVENTORY
function inventory() {
  return (
    heading(
      btn('export', icon('download', 17) + ' Export CSV', '', 'outline') +
        btn('stock', icon('plus', 17) + ' Add stock', '', 'primary'),
    ) +
    `<div class="panel inventory">
    ${toolbar(
      searchField('Product, brand or type') +
        select('category', 'Category', [['', 'All categories'], ...categories()]) +
        select('level', 'Availability', [
          ['', 'All stock'],
          ['alerts', 'Stock alerts'],
          ...stockLabels.map((s, i) => [i, s]),
        ]),
    )}
    <div id="listing"></div></div>`
  )
}
function inventoryList() {
  stockRows = data.stock.filter(
    (p) =>
      (!filters.category || filters.category === p.category) &&
      (!filters.level || (filters.level === 'alerts' ? level(p) > 0 : +filters.level === level(p))) &&
      match(filters.search, [name(p), p.keywords, p.category, p.unit].join(' ')),
  )
  return `${stats([
    ['Products', stockRows.length],
    ['On hand', sum(stockRows, 'stock')],
    ['Reserved', sum(stockRows, 'reserved')],
    ['Available', sum(stockRows, 'left')],
    ['Sold out', stockRows.filter((p) => !p.left).length],
  ])}
    <p class="explain">Available = on hand − reserved. A six-pack counts as one unit. Low stock means 1–5 units left.</p>
    <table class="stockgrid"><thead><tr><th>Product</th><th>Unit</th><th>On hand</th><th>Reserved</th><th>Available</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>${
      stockRows
        .map(
          (
            p,
          ) => `<tr><td><div class="client">${art(p)}<div><b>${h(name(p))}</b><small>${h(p.category)} · ${money(p.price)}</small></div></div></td>
      <td>${h(p.unit)}</td><td>${p.stock}</td><td>${p.reserved}</td>
      <td><b>${p.left}</b></td><td>${badge(stockLabels[level(p)])}</td><td>${btn('stock', icon('plus', 16) + ' Adjust', p.id, 'outline')}</td></tr>`,
        )
        .join('') || blanks(7, 'No matching products.')
    }</tbody></table>`
}
function stockModal(id, picker = false) {
  const p = product(id) || stockRows[0] || data.stock[0]
  const movements = data.audit.filter((a) => a.id === p.id)
  show(
    'Adjust inventory',
    `${
      picker
        ? select(
            'stockProduct',
            'Product',
            [...data.stock]
              .sort((a, b) => name(a).localeCompare(name(b)))
              .map((v) => [v.id, name(v) + ' · ' + v.unit]),
            p.id,
          )
        : ''
    }
    <div class="client">${art(p)}<div><h3>${h(name(p))}</h3><small>${h(p.unit)} · ${p.stock} on hand · ${p.reserved} reserved</small></div></div>
    ${select(
      'method',
      'Adjustment',
      [
        ['add', 'Add stock received'],
        ['set', 'Set on-hand count'],
      ],
      'add',
    )}
    <label>Quantity (${h(p.unit)})<input id="qty" type="number" min="1" max="100000" required step="1" value="1" inputmode="numeric"></label>
    <div class="stockcalc" aria-live="polite"></div>
    ${btn('saveStock', 'Save adjustment', p.id, 'primary')}
    ${movements.length ? `<div class="timeline"><h3>Stock adjustments</h3>${movements.map((a) => `<div><span>${a.before} → ${a.after} on hand · ${h(a.reason)}<small>${stamp(a.time)}</small></span></div>`).join('')}</div>` : ''}`,
  )
  const calculate = () => {
    const add = $('#method').value === 'add'
    const value = $('#qty').valueAsNumber
    const after = add ? p.stock + value : value
    $('#qty').min = add ? 1 : p.reserved
    const valid = $('#qty').validity.valid && after !== p.stock && after <= 100000
    $('.stockcalc').textContent = valid
      ? after + ' on hand − ' + p.reserved + ' reserved = ' + (after - p.reserved) + ' available'
      : 'Enter a new whole count that covers all reservations.'
    $('[data-act="saveStock"]').disabled = !valid
  }
  $('#qty').oninput = calculate
  $('#method').onchange = () => {
    $('#qty').value = $('#method').value === 'add' ? 1 : p.stock
    calculate()
  }
  if (picker) $('#stockProduct').onchange = (e) => stockModal(+e.target.value, true)
  calculate()
}
function exportStock() {
  const csv = [
    ['Product', 'Category', 'Unit', 'Price (ZAR)', 'On hand', 'Reserved', 'Available'],
    ...stockRows.map((p) => [name(p), p.category, p.unit, p.price / 100, p.stock, p.reserved, p.left]),
  ]
    .map((row) => row.map((v) => '"' + String(v).replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  a.download = 'Makarapa-Day-Inventory.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}

// STAFF ORDER ENTRY. The staff draft never changes the guest basket.
function manual(id) {
  const pick = !id
  draft = {
    id: id || 1,
    pick,
    lines: [],
    search: '',
    category: '',
    key: Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
  }
  editDraft()
}
function editDraft() {
  const u = user(draft.id)
  const blocked = !isOpen() || !u.service || !u.available
  show(
    'Place order',
    `${draft.pick ? select('client', 'Client & table', tableChoices(), u.id) : ''}
    <div class="spread"><div><h3>${h(u.name)}</h3><small>VIP ${u.number} · ${u.packageName}</small></div>
    <div class="balance"><b>${money(u.available)}</b><small>Available</small></div></div>
    ${
      blocked
        ? `<p>${!u.available ? 'No balance left on this tab.' : 'Ordering is paused or closed.'}</p>`
        : `
      <div class="picker">${search('find-drink', 'Search menu', 'Drink', draft.search)}
      ${select('group', 'Category', [['', 'All'], ...categories()], draft.category)}</div>
      <div id="choices"></div><div id="subtotal"></div>`
    }`,
    'wide-modal',
  )
  if (draft.pick)
    $('#client').onchange = (e) => {
      draft.id = +e.target.value
      draft.lines = []
      editDraft()
    }
  if (blocked) return
  $('#find-drink').oninput = (e) => {
    draft.search = e.target.value
    choices()
    $('#choices').scrollTop = 0
  }
  $('#group').onchange = (e) => {
    draft.category = e.target.value
    choices()
    $('#choices').scrollTop = 0
  }
  choices()
}
const totalDraft = () => draft.lines.reduce((n, l) => n + l.price * l.qty, 0)
function choices() {
  const left = user(draft.id).available - totalDraft()
  const list = data.stock
    .filter(
      (p) =>
        (!draft.category || p.category === draft.category) &&
        match(draft.search, [name(p), p.keywords, p.category, p.unit].join(' ')),
    )
    .sort((a, b) => b.featured - a.featured || a.id - b.id)
  const y = $('#choices').scrollTop
  $('#choices').innerHTML =
    list
      .map((p) => {
        const qty = draft.lines.find((l) => l.product === p.id)?.qty || 0
        const limit = !p.left
          ? 'Sold out'
          : qty >= p.left
            ? 'Stock limit'
            : p.price > left
              ? 'Short by ' + money(p.price - left)
              : ''
        return `<div class="drink">${art(p)}<div><b>${h(name(p))}</b><small>${h(p.unit)} · ${money(p.price)}${limit ? ' · ' + limit : ''}</small></div>
      <div class="qty">${qty ? btn('sub', icon('minus', 15), p.id, 'outline', `aria-label="Remove ${h(name(p))}"`) + '<b>' + qty + '</b>' : ''}
      ${btn('add', icon('plus', 16) + (qty ? '' : ' Add'), p.id, 'outline', `aria-label="Add ${h(name(p))}" ${limit ? 'disabled' : ''}`)}</div></div>`
      })
      .join('') || '<p class="empty">No matching products.</p>'
  $('#choices').scrollTop = y
  $('#subtotal').innerHTML =
    `<div class="spread"><div><b>${sum(draft.lines, 'qty')} items · ${money(totalDraft())}</b><small>${money(left)} left after order</small></div>
    ${btn('review', 'Review order ' + icon('arrow', 16), '', 'primary', draft.lines.length ? '' : 'disabled')}</div>`
}
function reviewDraft() {
  const u = user(draft.id)
  show(
    'Review order',
    `<h3>${h(u.name)} · VIP ${u.number}</h3>
    ${receiptLines({ items: draft.lines.map((i) => ({ ...i, name: name(product(i.product)), unit: product(i.product).unit })), previous: u.available, total: totalDraft() })}
    <div class="tools">${btn('edit', 'Edit order', '', 'outline')}${btn('place', 'Confirm order · ' + money(totalDraft()), '', 'primary')}</div>`,
  )
}
function service() {
  const { event } = data
  show(
    'Ordering settings',
    `${select(
      'phase',
      'Ordering window',
      [
        ['preorders', 'Pre-orders'],
        ['service', 'Event day'],
      ],
      event.phase,
    )}
    ${select(
      'availability',
      'Status',
      [
        ['open', 'Open'],
        ['paused', 'Paused'],
        ['closed', 'Closed'],
      ],
      event[event.phase],
    )}
    <p>Pausing or closing blocks new orders. The team can still process existing orders and guests can view their receipts.</p>
    ${btn('setService', 'Save settings', '', 'primary')}`,
  )
  $('#phase').onchange = (e) => {
    $('#availability').value = event[e.target.value]
  }
}
function show(title, html, cls = '') {
  modal.className = cls
  modal.innerHTML = `<div class="modal-head"><h2 id="dialogtitle">${h(title)}</h2>${btn('close', icon('close'), '', 'close', 'aria-label="Close"')}</div>
    <div class="modal-content">${html}<div role="alert"></div></div>`
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
async function manage(payload, fn) {
  if (busy) return
  busy = true
  try {
    const result = await api('manage', payload)
    data = await api('dashboard')
    render()
    fn(result)
  } catch (e) {
    if (modal.open) {
      const alert = $('[role="alert"]', modal)
      alert.textContent = failure(e)
      alert.scrollIntoView({ block: 'nearest' })
    } else notify(failure(e))
  } finally {
    busy = false
  }
}
function done(message) {
  modal.close()
  notify(message)
}
function act(b) {
  const id = +b.dataset.id
  const action = b.dataset.act
  if (busy) return
  switch (action) {
    case 'clear':
      Object.assign(filters, { search: '', category: '', level: '', pkg: '', table: '', status: 'Open' })
      if (params.has('level')) history.replaceState(null, '', url(page + '/'))
      return render()
    case 'status':
      filters.status = b.dataset.id
      return render()
    case 'manual':
      return manual(id)
    case 'history':
      return historyModal(id)
    case 'service':
      return service()
    case 'setService':
      return manage(
        { action: 'event', phase: $('#phase').value, status: $('#availability').value },
        () => done('Ordering settings updated.'),
      )
    case 'hold':
      return manage({ action: 'service', id, service: !user(id).service, adult: user(id).adult }, () =>
        historyModal(id),
      )
    case 'order':
      return orderModal(id)
    case 'cancel':
      return cancelModal(id)
    case 'return':
      if (!$('#reason').value.trim()) {
        $('#reason').value = ''
        return $('#reason').reportValidity()
      }
      return manage(
        { action: 'progress', id, status: $('#decision').value, reason: $('#reason').value.trim() },
        () => done(ref(id) + ' credited. Stock released.'),
      )
    case 'advance':
      return manage(
        { action: 'progress', id, status: b.dataset.next, ageChecked: !!$('#age')?.checked },
        () => {
          if (b.dataset.next === 'Delivered') done(ref(id) + ' delivered.')
          else orderModal(id)
        },
      )
    case 'stock':
      return stockModal(id, !id)
    case 'saveStock': {
      const p = product(id),
        add = $('#method').value === 'add'
      const stock = (add ? p.stock : 0) + $('#qty').valueAsNumber
      return manage(
        { action: 'stock', id, stock, previous: p.stock, reason: add ? 'Received' : 'Recount' },
        () => done(name(p) + ' · ' + product(id).left + ' available'),
      )
    }
    case 'export':
      return exportStock()
    case 'add':
    case 'sub': {
      const prior = draft.lines.find((i) => i.product === id)
      if (prior) prior.qty += action === 'add' ? 1 : -1
      else draft.lines.push({ product: id, qty: 1, price: product(id).price })
      draft.lines = draft.lines.filter((i) => i.qty)
      choices()
      $('#choices [data-act="' + action + '"][data-id="' + id + '"]')?.focus({ preventScroll: true })
      return
    }
    case 'review':
      return reviewDraft()
    case 'edit':
      return editDraft()
    case 'place': {
      const uid = draft.id
      return manage(
        {
          action: 'manual',
          id: uid,
          available: user(uid).available,
          key: draft.key,
          lines: draft.lines,
        },
        (o) => {
          show(
            'Order placed',
            `<h3>${ref(o.id)} · VIP ${user(uid).number}</h3>
          <p>${h(user(uid).name)} has ${money(user(uid).available)} left. The order is in the queue.</p>
          <div class="tools">${btn('close', 'Done', '', 'outline')}${link('orders/', 'Go to orders ' + icon('arrow', 17), 'primary')}</div>`,
          )
        },
      )
    }
    case 'close':
      return modal.close()
  }
}
async function refresh() {
  if (modal.open || busy || document.hidden) return
  try {
    const next = await api('dashboard')
    if (modal.open || busy) return
    if (JSON.stringify(next) === JSON.stringify(data)) {
      if (section === 'overview' && !document.activeElement?.classList.contains('point')) bindChart()
      return
    }
    data = next
    const field = document.activeElement
    render()
    if (field?.id) {
      const target = document.getElementById(field.id)
      target?.focus({ preventScroll: true })
      if (field.type === 'search') target?.setSelectionRange(field.selectionStart, field.selectionEnd)
    }
  } catch (e) {
    notify(failure(e))
  }
}
export async function init() {
  data = await api('dashboard')
  frame()
  render()
  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]')
    if (b && !b.disabled) act(b)
  })
  app.addEventListener('input', (e) => {
    if (e.target.id === 'lookup') {
      filters.search = e.target.value
      list()
    }
  })
  app.addEventListener('change', (e) => {
    const el = e.target
    if (el.closest('#desk') && el.id in filters) {
      filters[el.id] = el.value
      list()
    }
    if (el.id === 'period') {
      view.period = +el.value
      bindChart()
    }
    if (el.id === 'age')
      $('[data-act="advance"]').disabled =
        !el.checked || !data.orders.find((o) => o.id === +$('[data-act="advance"]').dataset.id).service
    if (el.dataset.pack) {
      const id = +el.dataset.order
      for (const box of $$('[data-pack]')) box.disabled = true
      manage(
        { action: 'progress', id, status: 'pack', product: +el.dataset.pack, packed: el.checked },
        () => {
          for (const box of $$('[data-pack]')) box.disabled = false
          $('[data-act="advance"]').disabled =
            !$$('[data-pack]').every((x) => x.checked) || !data.orders.find((o) => o.id === id).service
        },
      )
    }
  })
  addEventListener('vip-update', refresh)
  addEventListener('focus', refresh)
  document.addEventListener('visibilitychange', refresh)
  setInterval(refresh, 15000)
}
