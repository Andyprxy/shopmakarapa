// Original category illustrations for products without supplied photography.
import { h, url } from './ui.js'
const tints = {
  amber: '#ac501a',
  bubbly: '#273d2e',
  clear: '#7798a5',
  spirit: '#995531',
  juice: '#ea872f',
  pack: '#477259',
  can: '#cc2448',
  water: '#43a1c0',
  generic: '#666678',
}
function bottle(style, mark) {
  const tall = style === 'bubbly',
    neck = tall ? 52 : 39
  const form =
    style === 'can'
      ? 'M-17 18H17L19 24V102L16 108H-16L-19 102V24Z'
      : `M-8 7H8V${neck - 20}Q8 ${neck - 7} 19 ${neck + 1}Q23 ${neck + 5} 23 ${neck + 17}V101Q23 109 16 109H-16Q-23 109-23 101V${neck + 17}Q-23 ${neck + 5}-19 ${neck + 1}Q-8 ${neck - 7}-8 ${neck - 20}Z`
  return `<path d="${form}" fill="url(#glass)" stroke="#fff" stroke-opacity=".38"/>
 ${style === 'can' ? '<path d="M-17 19H17M-17 106H17" stroke="#ccc" stroke-width="3"/>' : '<rect x="-9" y="4" width="18" height="' + (tall ? 30 : 12) + '" rx="2" fill="url(#foil)"/>'}
 <rect x="-18" y="61" width="36" height="29" rx="2" fill="url(#paper)"/><path d="M-14 65H14M-14 86H14" stroke="#141114" stroke-opacity=".5" stroke-width=".7"/>
 <text x="0" y="80" fill="#171717" font-family="serif" font-weight="bold" font-size="13" text-anchor="middle">${h(mark)}</text>
 <path d="M-15 54v44" stroke="#fff" stroke-width="3" stroke-opacity=".18"/>`
}
export function art(p, cls = '') {
  const mark = p.brand
    .split(' ')
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  const base = bottle(p.style, mark),
    color = tints[p.style]
  let body = base
  if (p.unit.startsWith('6'))
    body =
      [-19, 0, 19]
        .map((x, i) => `<g transform="translate(${x} ${i % 2 ? 17 : 24}) scale(.73)">${base}</g>`)
        .join('') +
      `<path fill="url(#paper)" d="M-37 77H37L35 103H-35Z"/><text text-anchor="middle" font-family="sans-serif" font-weight="bold" y="95" font-size="14">6 PACK</text>`
  if (p.style === 'ice')
    body =
      '<path fill="url(#foil)" d="M-41 43L-30 101H30L41 43Z"/><ellipse cy="43" rx="41" ry="10" fill="#96b8ce"/><path d="M-20 39h13m5 5h17m-5-12h12" stroke="white" stroke-opacity=".75" stroke-width="12"/>'
  if (p.style === 'citrus')
    body =
      '<ellipse cy="87" rx="47" ry="14" fill="url(#foil)"/><circle cy="59" r="25" fill="#ffa" stroke="#eebb45" stroke-width="5"/><circle cx="18" cy="74" r="17" fill="#d9ffa1" stroke="#73ae46" stroke-width="4"/>'
  const data = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-55 0 110 116"><defs>
 <linearGradient id="glass"><stop stop-color="#0d0d0e"/><stop offset=".17" stop-color="${color}"/><stop offset=".23" stop-color="#fff" stop-opacity=".6"/><stop offset=".3" stop-color="${color}"/><stop offset=".78" stop-color="#180e08"/><stop offset=".91" stop-color="${color}"/><stop offset="1" stop-color="#090908"/></linearGradient>
 <linearGradient id="foil"><stop stop-color="#706867"/><stop offset=".25" stop-color="#fff"/><stop offset=".75" stop-color="#545252"/><stop offset="1" stop-color="#ddd"/></linearGradient>
 <linearGradient id="paper"><stop stop-color="#a09182"/><stop offset=".33" stop-color="#fff8ec"/><stop offset="1" stop-color="#b9a998"/></linearGradient></defs>${body}</svg>`
  const fallback = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(data)
  return `<img loading="lazy" class="art ${cls}" alt="${h(p.brand + ' ' + p.variant)}${p.photo ? '' : ' illustration'}" src="${p.photo ? url('assets/products/' + p.photo) : fallback}" ${p.photo ? 'data-fallback="' + fallback + '"' : ''}>`
}
document.addEventListener(
  'error',
  (e) => {
    if (e.target.dataset?.fallback) {
      e.target.src = e.target.dataset.fallback
      delete e.target.dataset.fallback
    }
  },
  true,
)
