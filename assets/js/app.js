import { page, setPage, admin, url, go, app, h, $, brand, link, icon, busy, storage } from './ui.js?v=credit1'
import { demo, demoData, api } from './connection.js?v=credit1'
import { event } from './config.js?v=credit1'
// Load the role's UI while the sign-in webhook is working. A full POST result
// is already the first snapshot. Older token-only responses get one immediate GET.
const loadView = () => admin ? import('./staff.js?v=credit1') : import('./guest.js?v=credit1')
async function access() {
  const demoInfo = await demoData(),
    help = page === 'verify'
  const choices = admin ? [{ name: 'VIP desk', code: demoInfo?.staffCode }] : demoInfo?.samples
  app.innerHTML = `<div class="invite">
 <header>${brand('')}${link(help ? '' : 'verify/', icon(help ? 'back' : 'help', 17) + (help ? 'Sign in' : 'Need help?'), 'help')}</header>
 <main><section class="poster">
 <div class="eyebrow"><i></i>8th annual event</div>
 <h1>MAKARAPA<br>DAY <em>Colour Ya<br>Manyora</em></h1>
 <div class="event"><span>${icon('calendar')}${event.dateLabel}</span><span>${icon('pin')}${event.venue}</span></div></section>
 <section class="login"><div class="eyebrow">${icon(admin ? 'lock' : 'crown', 20)}${admin ? 'Management portal' : 'VIP guest access'}</div>
 ${
   help
     ? `<h2>Access help</h2><p>Enter the private code issued to your table. Ask the VIP desk for help with a missing code or incorrect guest details.</p><p>Order with your prepaid credit. When it’s ready, present your confirmation email at the VIP bar. Bring ID for alcohol.</p>${link('', 'Back to sign in', 'btn')}`
     : `
 <h2>${admin ? 'Staff sign in' : 'Your VIP table'}</h2>
 <p>${admin ? 'Sign in to manage VIP orders and collections.' : 'Enter your private code to view your prepaid balance and order drinks for collection.'}</p>
 <form><label for="code">${admin ? 'Staff password' : 'Access code'}</label>
 <div class="input">${icon('lock', 18)}<input id="code" type="password" placeholder="${admin ? 'Enter password' : 'Enter your code'}" autocomplete="${admin ? 'current-password' : 'one-time-code'}" maxlength="150" required><button type="button" id="reveal" aria-label="Show code">${icon('eye')}</button></div>
 <div role="alert"></div>
 <button class="btn" type="submit">${admin ? 'Open dashboard' : 'Open my table'} ${icon('arrow')}</button></form>
 ${demo ? `<div class="test"><label for="test">Test access</label><select id="test"><option value="">Fill a test code</option>${choices.map((t) => `<option value="${t.code}">${admin ? 'VIP desk' : 'VIP ' + t.table + ' · ' + h(t.name)} · ${t.code}</option>`).join('')}</select></div>` : ''}
 ${link(admin ? '' : 'admin/', (admin ? 'Guest sign in' : 'Management portal') + icon('up', 15), 'portal')}`
 }
 </section></main>
 <footer><span>${demo ? 'Test mode · Emails simulated' : 'Makarapa Day 2026'}</span><span>18+ &nbsp; / &nbsp; Enjoy responsibly</span></footer></div>`
  if (help) return
  const code = $('#code')
  if (demo)
    $('#test').onchange = (e) => {
      code.value = e.target.value
      code.focus()
    }
  $('#reveal').onclick = (e) => {
    code.type = code.type === 'password' ? 'text' : 'password'
    e.currentTarget.setAttribute('aria-label', code.type === 'password' ? 'Show code' : 'Hide code')
    e.currentTarget.innerHTML = icon(code.type === 'password' ? 'eye' : 'hide')
  }
  $('form').onsubmit = busy($('[type=submit]'), async () => {
    const [{session}, view] = await Promise.all([api('login', { code: code.value }), loadView()])
    await start(session, view)
  })
}
async function start(initial, view) {
  try {
    if (page === 'verify') return await access()
    const opening = page === 'admin' || !page || page === 'vip'
    const destination = admin ? 'admin/overview' : 'menu'
    const s = initial || await api('session')
    if (!s.signed)
      return page && page !== 'admin' ? location.replace(url(admin ? 'admin/' : '')) : await access()
    if (opening) {
      history.replaceState(null, '', url(destination + '/'))
      setPage(destination)
      document.title = (admin ? 'Overview' : 'Menu') + ' · Makarapa Day VIP'
    }
    const mod = view || await loadView()
    await mod.init(s)
    document.addEventListener('click', async (e) => {
      if (!e.target.closest('[data-exit]')) return
      try {
        await api('logout')
        for (const key of Object.keys(sessionStorage))
          if (key.startsWith('makarapa:' + window.mode + ':') && key.includes(admin ? 'staff-' : 'vip-'))
            sessionStorage.removeItem(key)
        location.replace(url(admin ? 'admin/' : ''))
      } catch {
        alert('Sign out failed. Please reconnect and retry.')
      }
    })
  } catch (e) {
    console.error(e)
    app.innerHTML = `<main class="narrow"><h2>Unable to open the lounge</h2><p>${h(e.message)}</p><button class="btn">Try again</button></main>`
    $('button').onclick = () => location.reload()
  }
}
addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
start()
