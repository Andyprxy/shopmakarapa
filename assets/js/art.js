// Original silhouette library. Each path draws the right half of the vessel
// in a 120 x 144 frame. Mirroring keeps the profiles smooth at small sizes.
const profiles = {
  julio: 'M0 33H13Q15 33 15 35V45Q15 47 10 47V51H12V54H10V59C10 67 39 63 39 85V122Q39 133 32 133H0',
  reserve: 'M0 18H13V31H10V38H11V42H9L10 58C10 65 34 67 34 80L31 126Q31 133 26 133H0',
  julio42: 'M0 2H9Q10 2 10 4V15H8V21H9V27H8L8 43C8 51 23 51 23 61L17 126Q17 133 13 133H0',
  azul: 'M0 1C8 1 13 6 13 12Q13 18 9 20L10 23H12L12 26H9C5 48 6 58 16 76Q29 97 28 110Q28 120 21 125V128H23V132L19 133H0',
  azulGold: 'M0 3H8Q11 4 11 10L10 21H8V25H11V28H9C7 47 7 61 19 81C33 105 27 117 21 126V130L17 133H0',
  patron: 'M0 38C14 38 17 46 10 53L10 56H14V62H11V67Q39 68 39 81L38 122Q38 133 28 133H0',
  squat: 'M0 28H12V40H9V46H11V49H9L10 63C10 72 36 67 36 84V126Q36 133 30 133H0',
  casa: 'M0 13H11V24H8V28H10V32H8L9 54C9 64 27 59 27 73V128L24 133H0',
  flat: 'M0 16H11V28H9V35H10V38H9L10 57L29 65Q32 67 32 73V128L28 133H0',
  olmeca: 'M0 23H12V35H10V39H11V42H9V55L29 60 32 65V128L29 133H0',
  champagne: 'M0 8H7L8 10V15L7 17L9 32C12 63 25 58 25 89V128Q25 133 20 133H0',
  dom: 'M0 12H8L9 14V18H7L9 36C11 59 29 53 29 87V127Q29 133 23 133H0',
  cristal: 'M0 6H7V10H8V15H7L9 34C10 61 23 55 23 82V129L21 133H0',
  ace: 'M0 5H8V12L7 14L9 35C10 61 27 55 27 87V128Q27 133 23 133H0',
  wine: 'M0 9H8V21H7L8 51C8 59 22 58 22 74V128Q22 133 19 133H0',
  burgundy: 'M0 10H8V22H7L8 46C10 63 25 61 25 85V129Q25 133 22 133H0',
  henny: 'M0 19H10V32H8V38H10V42H9C9 68 33 62 33 84V94L30 126Q30 133 24 133H0',
  remy: 'M0 15H10V28H9V34H10V38H8L10 54C12 76 34 63 34 94Q34 111 28 128L25 133H0',
  xo: 'M0 30H13L14 33V42L10 45V49H13V54H11V58C11 66 42 60 42 82C42 99 28 111 25 123L28 126V130Q27 133 22 133H0',
  paradis: 'M0 25H12L16 31L11 42H9V47H11V51H9C10 75 43 63 43 96Q43 115 22 125L23 130L20 133H0',
  blue: 'M0 26H12V37H10V44H12V47H10L11 57C11 69 36 62 36 78L31 128L28 133H0',
  dusse: 'M0 31H13V44H11V47H13V52H10V57C49 61 53 113 24 128L23 132L19 133H0',
  walker: 'M0 11H9V25H8V29H9V32H8L9 51Q10 57 23 63L24 66V130L22 133H0',
  jack: 'M0 16H10V29H8V34L10 36L8 39L10 42L8 45L10 48L9 51L11 55L28 60V65H27V126H28V130L25 133H0',
  jameson: 'M0 11H9V26H8V32H9V35H8L9 53Q9 60 20 62Q25 63 25 73V128L22 133H0',
  glen: 'M0 9H9V20H8L9 42C10 56 26 59 26 71L24 128Q24 133 18 133H0',
  mac: 'M0 12H9V23H8V30H9V33H8L9 47Q10 55 27 61L28 67L24 127L21 133H0',
  chivas: 'M0 22H11V34H9L10 49H12V52H10Q11 65 29 68Q33 70 32 80L29 126Q29 133 24 133H0',
  ciroc: 'M0 5H8V16H7L8 47C9 60 20 58 20 73V129L18 133H0',
  goose: 'M0 4H8V15H7L8 54Q9 61 18 65Q21 67 21 75V130L19 133H0',
  belvedere: 'M0 4H8V17H7L8 53Q8 60 21 64L22 68V129L20 133H0',
  absolut: 'M0 25H10V39H9V50Q29 53 29 72V128Q29 133 25 133H0',
  hendricks: 'M0 36H12V46H10V49H12V53H10V59Q33 60 33 74V127Q33 133 28 133H0',
  tanq: 'M0 19H10V32H9V43L11 48L28 55V59H29V64H28V127L25 133H0',
  gin: 'M0 14H10V30H9V52Q9 59 28 60V128L25 133H0',
  tequila: 'M0 15H10V32H8V46L9 56Q10 61 25 65L27 69V129L24 133H0',
  jager: 'M0 24H11V38H9V52L30 57L33 61V127L29 133H0',
  amarula: 'M0 21H11V35H9L11 53L25 63Q33 69 32 84L28 128L25 133H0',
  cream: 'M0 21H11V36H9L11 54Q31 58 31 76V127Q31 133 25 133H0',
  billiato: 'M0 18H12V29H9V32H11V36H9L10 51Q11 60 30 64L31 69L28 128L25 133H0',
  beer: 'M0 14H8L9 18H7V22Q10 26 8 30L10 53C11 68 21 67 21 83V127Q21 133 16 133H0',
  corona: 'M0 11H8L9 15H7V19L8 23L8 33L11 53Q11 60 19 69L20 74V127Q20 133 16 133H0',
  savanna: 'M0 28H9L10 32H8L9 38L11 57C12 71 28 65 28 85V126Q28 133 22 133H0',
  cider: 'M0 17H8L9 21H7V25L9 28L10 48C11 71 23 64 23 80V127Q23 133 18 133H0',
  rtd: 'M0 12H8L9 16H7V22L9 30L11 58L19 79Q21 88 19 97L18 116L20 125V130L17 133H0',
  slim: 'M0 29H18V32H17L21 39V122L18 130V133H0',
  can: 'M0 46H22V49H21L26 56V123L22 130V133H0',
  mini: 'M0 57H21V60H20L24 67V124L21 130V133H0',
  monster: 'M0 17H21V20H20L25 28V123L22 131V133H0',
  water:
    'M0 15H9V27H8V30H11V32H9Q9 38 15 41Q23 47 23 57V72L20 80V89L23 98V126L20 132H14L12 130L10 133H0',
  aquelle: 'M0 22H10V35H9V39H12V41H9C10 50 25 47 25 64Q25 72 22 79V96L25 108V127L21 133H0',
  juice: 'M0 18H25V27L28 43V133H0',
}
const brands = {
  'Don Julio': 'julio',
  'Clase Azul': 'azul',
  Patrón: 'patron',
  Casamigos: 'casa',
  818: 'flat',
  Volcán: 'mac',
  Avión: 'squat',
  Olmeca: 'olmeca',
  'José Cuervo': 'flat',
  'Dom Pérignon': 'dom',
  'Louis Roederer': 'cristal',
  'Armand de Brignac': 'ace',
  'Luc Belaire': 'dom',
  Hennessy: 'henny',
  Martell: 'remy',
  'Rémy Martin': 'remy',
  "D'Ussé": 'dusse',
  'Bisquit & Dubouché': 'blue',
  Courvoisier: 'remy',
  Klipdrift: 'chivas',
  KWV: 'flat',
  Richelieu: 'jameson',
  'Olof Bergh': 'flat',
  "Van Ryn's": 'blue',
  'Johnnie Walker': 'walker',
  Glenfiddich: 'glen',
  'The Glenlivet': 'glen',
  'The Macallan': 'mac',
  Jameson: 'jameson',
  'Chivas Regal': 'chivas',
  "Jack Daniel's": 'jack',
  'Bain’s': 'mac',
  Glenmorangie: 'glen',
  'Monkey Shoulder': 'squat',
  'Ballantine’s': 'flat',
  'Bell’s': 'chivas',
  Cîroc: 'ciroc',
  'Grey Goose': 'goose',
  Belvedere: 'belvedere',
  Absolut: 'absolut',
  SKYY: 'goose',
  Cruz: 'belvedere',
  Smirnoff: 'jameson',
  Tanqueray: 'tanq',
  "Hendrick's": 'hendricks',
  'Bombay Sapphire': 'gin',
  Malfy: 'absolut',
  Inverroche: 'cream',
  'Six Dogs': 'squat',
  Musgrave: 'gin',
  'Whitley Neill': 'absolut',
  Billiato: 'billiato',
  Jägermeister: 'jager',
  Amarula: 'amarula',
  'Southern Comfort': 'flat',
  Kahlúa: 'remy',
  Cointreau: 'jager',
  Malibu: 'jameson',
  Bumbu: 'chivas',
  Aperol: 'remy',
  'The Chocolate Block': 'burgundy',
  Corona: 'corona',
  Savanna: 'savanna',
  Appletiser: 'cider',
  Grapetiser: 'cider',
  'Red Bull': 'slim',
  Monster: 'monster',
  Schweppes: 'mini',
  'Fitch & Leedes': 'slim',
  aQuellé: 'aquelle',
  'Rose’s': 'goose',
}
export function profile(p) {
  if (p.brand === 'Don Julio' && p.variant === '1942') return 'julio42'
  if (p.brand === 'Don Julio' && p.variant === 'Ultima Reserva') return 'reserve'
  if (p.brand === 'Clase Azul' && p.variant === 'Gold') return 'azulGold'
  if (p.brand === 'Martell' && p.variant === 'Blue Swift') return 'blue'
  if (p.variant === 'XO' && p.category === 'Cognac' && p.brand !== "D'Ussé") return 'xo'
  if (p.variant === 'Paradis') return 'paradis'
  if (p.brand === 'Windhoek') return 'monster'
  if (p.category === 'Ready-to-drink') return p.unit.includes('330') ? 'slim' : 'rtd'
  if (brands[p.brand]) return brands[p.brand]
  if (p.category === 'Wine') return 'wine'
  if (p.category === 'Cider') return 'cider'
  if (p.category === 'Liqueurs') return 'cream'
  return (
    { bubbly: 'champagne', pack: 'beer', amber: 'jameson', clear: 'gin', spirit: 'tequila' }[p.style] ||
    p.style
  )
}
const details = {
  julio: 'M-14 47H14 M-37 84Q0 79 37 84',
  julio42: 'M-10 15H10 M-8 27H8',
  azul: 'M-10 20H10 M-12 27H12 M-23 125H23',
  patron: 'M-12 54H12 M-13 62H13',
  xo: 'M-14 45H14 M-11 54H11',
  dusse: 'M-12 44H12',
  blue: 'M-13 38H13',
  walker: 'M-10 26H10',
  jack: 'M-10 30H10',
  can: 'M-22 50H22 M-22 129H22',
  slim: 'M-18 33H18 M-19 129H19',
  mini: 'M-21 61H21 M-21 129H21',
  monster: 'M-21 21H21 M-23 129H23',
  water: 'M-10 27H10M-23 60H23M-23 67H23M-23 105H23M-23 112H23M-23 119H23',
  aquelle: 'M-10 36H10M-25 69H25M-25 117H25',
  juice: 'M-25 27H25M-28 43H28 M-25 27L-10 43 M25 27L10 43',
}
function drawing(type) {
  if (type === 'ice')
    return '<path d="M-47 65H47L35 128Q35 133 29 133H-29Q-35 133-35 128ZM-49 58H49V64H-49Z"/><rect x="-26" y="19" width="26" height="26" rx="5" transform="rotate(-19)"/><rect x="12" y="23" width="27" height="27" rx="4" transform="rotate(13)"/><path d="M-40 58V51L-21 47L-18 58L-16 49L3 48L4 58L39 51L42 58"/><path d="M-41 79Q0 145 41 79" fill="none" stroke="#96969d" stroke-width="3"/>'
  if (type === 'citrus')
    return '<path d="M-55 114H55L45 127H-45Z"/><circle cx="-17" cy="80" r="32"/><circle cx="21" cy="89" r="27" stroke="#888" stroke-width="2"/><path d="M-39 80H-5M-17 57V102M-34 63L-4 93M-34 97L-3 66 M21 68V109M1 89H41M7 75L35 103M7 103L35 75" stroke="#888" stroke-width="2"/>'
  const d = profiles[type]
  const top = d.split(' ')[1].match(/^\d+/)[0]
  return (
    '<path d="' +
    d +
    'Z"/><path transform="scale(-1 1)" d="' +
    d +
    'Z"/><rect x="-1" y="' +
    top +
    '" width="2" height="' +
    (133 - top) +
    '"/>' +
    (details[type]
      ? '<path d="' + details[type] + '" fill="none" stroke="#96969e" stroke-width="1.35"/>'
      : '')
  )
}
export function art(p, cls = '') {
  const type = profile(p)
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -2 120 145" fill="#fff">' +
    drawing(type) +
    '</svg>'
  return (
    '<img loading="lazy" class="art ' +
    cls +
    '" alt="" data-shape="' +
    type +
    '" src="data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(svg) +
    '">'
  )
}
