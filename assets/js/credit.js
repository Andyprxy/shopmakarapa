import { money, packages } from './config.js?v=credit1'

// The server balance never includes the local basket. Render both numbers without
// mutating either one. The native progress element supplies the accessible value.
export function creditMeter(compact = false) {
  return `<div class="${compact ? 'credit-mini' : 'credit'}" data-meter>
    <span data-credit-label></span>
    <strong data-credit-value></strong>
    <div class="credit-track">
      <progress aria-label="Prepaid credit remaining"></progress>
      <div class="credit-fill" aria-hidden="true"></div>
    </div>
    ${compact ? '' : '<small data-credit-note></small>'}
  </div>`
}

export function updateCredit(scope, table, available, basket = 0) {
  const limit = table.credit ?? packages[table.plan].credit
  const left = Math.max(0, available - basket)
  const amount = money(left)
  const label = basket ? 'Credit after basket' : 'Available credit'
  const note = basket > available
    ? money(basket - available) + ' over budget'
    : basket ? money(available) + ' balance − ' + money(basket) + ' in basket'
             : money(limit - available) + ' used of ' + money(limit)
  for (const meter of scope.querySelectorAll('[data-meter]')) {
    const progress = meter.querySelector('progress')
    const value = meter.querySelector('[data-credit-value]')
    const hint = meter.querySelector('[data-credit-note]')
    const changed = value.textContent && value.textContent !== amount
    meter.querySelector('[data-credit-label]').textContent = label
    value.textContent = amount
    if (hint) hint.textContent = note
    meter.classList.toggle('credit-over', basket > available)
    progress.max = limit || 1
    progress.value = left
    progress.setAttribute('aria-label', label)
    progress.setAttribute('aria-valuetext', amount + ' of ' + money(limit))
    meter.querySelector('.credit-fill').style.transform = 'scaleX(' + progress.position + ')'
    if (changed && value.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      value.animate([{opacity:.55}, {opacity:1}], {duration:240})
    }
  }
  const announcement = scope.querySelector('[data-credit-live]')
  if (announcement) announcement.textContent = label + ' ' + amount + '. ' + note
}
