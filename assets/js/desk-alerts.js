// Browser audio must first be enabled by a user gesture.
export function deskAlerts(orders, toast) {
  const button = document.querySelector('#sound')
  const status = document.querySelector('#sync')
  const preference = 'makarapa:webhooks:desk-audio'
  const seen = new Set(orders.map(o => o.ref))
  let context
  function label() {
    const on = context?.state === 'running' && sessionStorage.getItem(preference) === 'on'
    button.setAttribute('aria-pressed', String(!!on))
    button.textContent = on ? 'Sound on' : 'Enable sound'
  }
  function beep() {
    if (context?.state !== 'running' || sessionStorage.getItem(preference) !== 'on') return
    const start = context.currentTime
    for (const offset of [0, 0.19]) {
      const tone = context.createOscillator(), volume = context.createGain()
      const at = start + offset
      tone.frequency.value = 880
      volume.gain.setValueAtTime(0, at)
      volume.gain.linearRampToValueAtTime(0.14, at + 0.009)
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
      tone.connect(volume).connect(context.destination)
      tone.start(at)
      tone.stop(at + 0.17)
    }
  }
  function prepare() {
    context ??= new AudioContext()
    context.onstatechange = label
    label()
  }
  button.onclick = async () => {
    if (button.getAttribute('aria-pressed') === 'true') {
      sessionStorage.removeItem(preference)
      label()
      return
    }
    try {
      prepare()
      await context.resume()
      sessionStorage.setItem(preference, 'on')
      label()
      beep()
    } catch { toast('Audio unavailable. Visual alerts are still active.') }
  }
  if (sessionStorage.getItem(preference) === 'on') {
    try { prepare() } catch { label() }
  }
  label()
  return {
    sync(ok) {
      status.textContent = ok ? 'Loaded ' + new Date().toLocaleTimeString('en-GB', {timeZone:'Africa/Johannesburg'}) : 'Offline'
      status.classList.toggle('offline', !ok)
    },
    update(next) {
      const added = next.filter(o => !seen.has(o.ref))
      for (const o of added) seen.add(o.ref)
      const active = added.filter(o => !['Cancelled','Collected'].includes(o.status))
      if (!active.length) return
      const first = active[0]
      toast(active.length === 1 ? 'New order · ' + first.ref + ' · VIP ' + first.table :
        active.length + ' new orders · Latest ' + first.ref)
      beep()
    }
  }
}
