import {
  page,
  storage,
  admin,
  session,
  api,
  url,
  app,
  link,
  brand,
  icon,
  local,
  h,
  $,
  onForm,
  showCode,
  go,
  failure,
} from './ui.js'

function invitation() {
  const e = session.event
  const help = page === 'verify'
  const date = local(e.date, { day: 'numeric', month: 'long', year: 'numeric' })
  const signIn = `<h2>Open your tab</h2>
    <p>Select your name and enter any demo code.</p>
    <form id="access">
      <label>Your name &amp; table
        <span class="input select-box">${icon('user')}
        <select name="table" required>${session.tables.map((t) => `<option value="${t.id}">${h(t.name)} · VIP ${h(t.number)}</option>`).join('')}</select>
        ${icon('down', 18)}</span></label>
      <label>Access code
        <span class="input">${icon('lock')}<input name="code" type="password" id="code" autocomplete="off" placeholder="Enter any code" required maxlength="150">
        <button type="button" id="reveal" aria-label="Show code">${icon('eye')}</button></span></label>
      <div role="alert"></div>
      <button type="submit" class="btn">Open my tab ${icon('arrow', 22)}</button>
    </form>
    ${link('admin/', 'Admin portal ' + icon('up', 17), 'trouble')}`
  const guidance = `<h2>Guest access</h2>
    <p>Choose a guest from the list. Their VIP table is already linked. Any non-blank code works in this demo. Use a made-up code.</p>
    <p>Guest and admin pages share fictional orders in this browser. To switch tables, open Account and choose Change guest.</p>
    ${link('', icon('back') + ' Back to sign-in', 'btn')}
    <button class="trouble" id="reset">Reset demo data</button>`
  app.innerHTML = `<div class="invitation">
    <div class="night" aria-hidden="true"></div>
    <header>${brand()}${help ? link('', icon('back') + ' Sign in', 'assist') : link('verify/', icon('help', 19) + ' Need help?', 'assist')}</header>
    <main>
    <section class="poster" aria-label="Event details">
      <p class="edition">${h(e.anniversary)}</p>
      <h1>MAKARAPA<br><span>DAY</span></h1>
      <p class="script">${h(e.theme)}</p>
      <div class="event"><div>${icon('calendar', 22)}<b>${h(date)}</b></div><div>${icon('pin', 22)}
      <div><b>${h(e.venue)}</b><small>${h(e.location)}</small></div></div></div>
    </section>
    <section class="access">
      <div class="eyebrow">${icon('crown', 21)} VIP table access</div>
      ${help ? guidance : signIn}
    </section></main>
    <footer><span><i></i> Demo mode</span><span>18+ &nbsp; · &nbsp; Enjoy responsibly</span></footer>
  </div>`
  if (help) {
    $('#reset').onclick = async () => {
      if (
        !confirm(
          'Restore the sample tables, orders and stock in this browser? All demo changes will be lost.',
        )
      )
        return
      await api('reset')
      clearGuest()
      go('')
    }
    return
  }
  showCode()
  onForm($('#access'), async (fields) => {
    await api('login', fields)
    clearGuest()
    location.replace(url('vip/'))
  })
}
function clearGuest() {
  for (const item of ['md-checking', 'md-menu']) storage.removeItem(item)
}
async function start() {
  try {
    if (page === 'admin') return location.replace(url('admin/overview/'))
    Object.assign(session, await api('session'))
    if (admin) return await (await import('./staff.js')).init()
    if (page === 'verify' || !page) return invitation()
    if (!session.signed) return location.replace(url())
    await (await import('./guest.js')).init()
  } catch (e) {
    console.error(e)
    app.innerHTML = `<main class="wrap stack"><h1>Unable to open the demo</h1><p>${h(failure(e))}</p>
      <p>Allow site storage in this browser, then reload.</p><button class="btn">Try again</button></main>`
    $('button').onclick = () => location.reload()
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
start()
