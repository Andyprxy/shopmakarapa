// Makarapa Day 2026 VIP Bar Menu, page 1. Integer ZAR, VAT included.
// Unspecified volumes stay unspecified. Never infer a shot from a bottle price.
export const categories = [
  'Champagne',
  'Cognac',
  'Whiskey and whisky',
  'Tequila',
  'Vodka, gin and liqueur',
  'Beer and ciders',
  'Mixers and soft drinks',
  'Energy drinks and water',
]
export const menu = []
function item(c, id, name, shape, colour, paper, price, shot = 0, unit = 'Bottle', alcohol = c < 6) {
  const base = { category: categories[c], id, name, shape, colour, paper, alcohol, unit, price }
  menu.push(base)
  if (shot) menu.push({ ...base, id: id + '-shot', price: shot, unit: 'Shot · 25 ml' })
}
item(0, 'brut', 'Moët & Chandon Brut Impérial', 'champagne', '18392b', 'f1d89c', 2100)
item(0, 'nectar', 'Moët & Chandon Nectar Impérial', 'champagne', '252a28', 'e6ac55', 2500)
item(
  0,
  'nectar15',
  'Moët & Chandon Nectar Impérial',
  'champagne',
  '252a28',
  'e6ac55',
  4000,
  0,
  'Bottle · 1.5 L',
)
item(0, 'yellow', 'Veuve Clicquot Yellow Label', 'cristal', '193630', 'ffa512', 2400)
item(0, 'yellow15', 'Veuve Clicquot Yellow Label', 'cristal', '193630', 'ffa512', 4150, 0, 'Bottle · 1.5 L')
item(0, 'rich', 'Veuve Clicquot Rich', 'cristal', 'c3c7cb', 'ffb739', 3000)
item(0, 'dom', 'Dom Pérignon Luminous', 'dom', '1c332c', 'b5dca5', 9800)
item(0, 'ace', 'Armand de Brignac Brut', 'ace', 'dba64c', 'ffe699', 12990)
item(0, 'demi', 'Armand de Brignac Demi Sec', 'ace', 'd8816d', 'ffe4da', 14990)
item(1, 'vs', 'Hennessy VS', 'henny', '97420e', 'f8e4b8', 1650)
item(1, 'vsop', 'Hennessy VSOP', 'henny', '803710', 'e7c18b', 2800)
item(1, '1738', 'Rémy Martin 1738', 'remy', '9e4517', 'edcd85', 4000)
item(1, 'xo', 'Hennessy XO', 'xo', '853414', 'edc48e', 9100)
item(1, 'paradis', 'Hennessy Paradis', 'paradis', 'b86123', 'ffdda0', 30000)
item(2, 'jameson', 'Jameson Original', 'jameson', '165b39', 'f8e6bd', 1000, 40)
item(2, 'reserve', 'Jameson Select Reserve', 'jameson', '12382b', 'd6aa64', 1400)
item(2, 'glen12', 'Glenmorangie 12 Year Old', 'glen', 'db8921', 'fce6ab', 1850)
item(2, 'glen18', 'Glenmorangie 18 Year Old', 'glen', 'ac5623', 'edd9ae', 5500)
item(3, 'ejb', 'El Jimador Blanco', 'flat', 'c2d2d6', 'f8fbfa', 1100, 40)
item(3, 'ejr', 'El Jimador Reposado', 'flat', 'd6953e', 'fff0be', 1100, 40)
item(3, 'djb', 'Don Julio Blanco', 'julio', 'abc7cc', 'f0ede2', 1800, 65)
item(3, 'djr', 'Don Julio Reposado', 'julio', 'ba752a', 'ffda96', 2350, 80)
item(3, '1942', 'Don Julio 1942', 'julio42', 'a75919', 'fbd494', 11990)
item(4, 'ciroc', 'Ciroc Original', 'ciroc', '81afdd', 'e2f2ff', 1200, 45)
item(4, 'tanq', 'Tanqueray London Dry', 'tanq', '268557', 'efe9c6', 800, 55)
item(4, 'amber', 'Inverroche Amber', 'cream', 'a3531c', 'f4ecde', 1200)
item(4, 'jager', 'Jägermeister', 'jager', '174934', 'f99442', 900, 35)
item(5, 'corona', 'Corona', 'can', 'e4ded2', 'ffbd38', 50, 0, 'Can · 410 ml')
item(5, 'cero', 'Corona Cero (alcohol free)', 'corona', 'e9bc51', 'cee5ff', 45, 0, 'Bottle · 355 ml', false)
item(5, 'ice', 'Ice Tropez', 'cider', 'efb8a5', 'fff4e7', 125, 0, 'Bottle · 275 ml')
;['Tonic', 'Sugar Free Tonic', 'Lemonade', 'Ginger Ale', 'Soda Water', 'Dry Lemon'].forEach((v, i) =>
  item(
    6,
    'sch' + i,
    'Schweppes ' + v,
    'mini',
    ['d4d6df', '89b5d1', 'ffe563', '61aa85', '8faabb', 'ffd434'][i],
    'fff0aa',
    30,
    0,
    '200 ml',
  ),
)
item(6, 'coke', 'Coke', 'can', 'd12630', 'fff2f0', 35, 0, '300 ml')
item(6, 'sprite', 'Sprite', 'can', '179461', 'd7f5cf', 35, 0, '300 ml')
item(6, 'apple', 'Appletiser', 'can', '439254', 'defbbe', 45, 0, '330 ml')
item(6, 'cran', 'Liqui-Fruit Cranberry', 'can', 'ae2b5a', 'fce3cd', 35, 0, '300 ml')
item(6, 'orange', 'Liqui-Fruit Orange', 'can', 'f18126', 'ffe79c', 35, 0, '300 ml')
item(6, 'lime', 'Lime cordial', 'goose', '82a747', 'fff0c9', 180)
item(6, 'dash', 'Lime cordial', 'goose', '82a747', 'fff0c9', 10, 0, 'Dash')
;['Original', 'Watermelon', 'Strawberry & Apricot'].forEach((v, i) =>
  item(
    7,
    'bull' + i,
    'Red Bull ' + v,
    'slim',
    ['334fbb', 'e04252', 'fd9641'][i],
    'e8edf8',
    45,
    0,
    '250 ml',
  ),
)
item(7, 'still', 'Valpre Still', 'water', '90b4ce', 'd3edfc', 30, 0, 'Bottle · 500 ml')
item(7, 'spark', 'Valpre Sparkling', 'water', '78c0ad', 'e6fff4', 30, 0, 'Bottle · 500 ml')
export const byId = new Map(menu.map((p) => [p.id, p]))
export const bottles = (lines) => lines.reduce((n, l) => n + (l.unit.startsWith('Bottle') ? l.qty : 0), 0)
export function totals(orders) {
  const units = new Map()
  for (const o of orders)
    if (o.status !== 'Cancelled')
      for (const { id, qty } of o.lines) units.set(id, (units.get(id) || 0) + qty)
  return menu.map((p) => ({ ...p, qty: units.get(p.id) || 0 })).sort((a, b) => b.qty - a.qty)
}
