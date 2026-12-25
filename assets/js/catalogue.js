// Editable demonstration units and prices in rand. The optional last field indexes common names.
const rows = `
#Tequila|spirit
Don Julio|Blanco:1800,Reposado:2500,Añejo:3000,1942:9000,Ultima Reserva:25000
Clase Azul|Reposado:8500,Gold:15000
Casamigos|Blanco:2200,Reposado:2800
Patrón|Silver:2200,Reposado:2500
818|Reposado:2800
Volcán|X.A:7500
Avión|Reserva 44:6500
Olmeca|Gold:900,Blanco:900
José Cuervo|Gold:900
#Champagne|bubbly
Moët & Chandon|Brut Impérial:2000,Nectar Impérial:2500,Nectar Rosé:3000,Ice Impérial:2800|moet
Veuve Clicquot|Yellow Label:2500,Rich:3000,Rich Rosé:3500
Dom Pérignon|Vintage:10000,Rosé:18000
Armand de Brignac|Brut Gold:16000,Rosé:20000|ace of spades
Louis Roederer|Cristal:12000
#Sparkling wine|bubbly
Luc Belaire|Rosé:1800,Luxe:1800,Bleu:2000
#Cognac|amber
Hennessy|VS:1400,VSOP:2200,XO:6500,Paradis:25000|henny
Rémy Martin|VSOP:2200,1738:3000,XO:6000
Martell|VS:1200,Cordon Bleu:5500
D'Ussé|VSOP:2800,XO:7500
Bisquit & Dubouché|VS:1300
Courvoisier|VSOP:2000
#Brandy & spirits|amber
Martell|Blue Swift:2000|cognac spirit drink
Klipdrift|Premium:900,Export:750|South African collection
KWV|3 Year:650,5 Year:800,10 Year:1200,15 Year:1900|South African collection
Richelieu|10 Year:950,International:750|South African collection
Olof Bergh|Solera:700|South African collection
Van Ryn's|12:1500|South African collection
#Whisky|amber
Johnnie Walker|Black:1200,Double Black:1500,Gold Label Reserve:1800,Blue Label:6000
Glenfiddich|12:1500,15:2200,18:3500,21:6500
The Glenlivet|12:1500,15:2200,18:3500
The Macallan|12:3000,18:12000
Jameson|Original:1000,Select Reserve:1400,18:4500,Triple Triple:1250
Bain’s|Cape Mountain Whisky:950|South African collection
Three Ships|5 Year:850|South African collection
Ballantine’s|Finest:850
Glenmorangie|The Original 12:1600
Monkey Shoulder|Original:1500
J&B|Rare:750
Bell’s|Extra Special:750
Grant’s|Triple Wood:800
Chivas Regal|12:1200,18:2500
Jack Daniel's|Old No. 7:1100
#Vodka|clear
Belvedere|:2000
Grey Goose|:2200
Cîroc|Original:1600,Pineapple:1800,Mango:1800,Summer Citrus:1800
Absolut|:1000
SKYY|:900
Cruz|Watermelon:1000,Vintage Black:900
Smirnoff|1818:650
Russian Bear|Original:600|South African collection
#Gin|clear
Hendrick's|:1500
Bombay Sapphire|:1200
Tanqueray|London Dry:1100,No. Ten:1800
Beefeater|Pink:1000
Malfy|Gin Rosa:1300
Inverroche|Amber:1400
Gordon's|London Dry:700,Premium Pink:800
Six Dogs|Blue:1300|South African collection
Musgrave|Pink:1100|South African collection
Wixworth|Dry Gin:1000|South African collection
Tanqueray|Flor de Sevilla:1350
Whitley Neill|Raspberry:1150
#Liqueurs|spirit
Billiato|:1200|South African collection
Amarula|Cream:650,Ethiopian Coffee:700|South African collection
Jack Daniel's|Tennessee Honey:1200|whisky liqueur
Jägermeister|:1000,Cold Brew Coffee:1200
Southern Comfort|:900
Strawberry Lips|:650
Cape Velvet|:550
Baileys|Original:800
Malibu|:900|rum
Kahlúa|:900
Nachtmusik|Chocolate:600|South African collection
Wild Africa|Cream:600|South African collection
Cointreau|Original:1200
#Aperitifs|spirit
Aperol|:950
#Cap Classique|bubbly
House of BNG|Brut:1200,Brut Rosé:1400|South African collection
Krone|Night Nectar:650,Night Nectar Rosé:650|South African collection
Pongrácz|Brut:650,Rosé:750|South African collection
Graham Beck|Brut:750,Bliss Nectar:850|South African collection
#Sparkling wine|bubbly
J.C. Le Roux|La Fleurette:450|South African collection
#Wine|bubbly
Durbanville Hills|Sauvignon Blanc:400|South African collection
The Chocolate Block|:900|South African collection
Nederburg|Baronne:450,Stein:350|South African collection
Four Cousins|Natural Sweet Rosé:300,Natural Sweet Red:300|South African collection
Robertson Winery|Sweet Rosé:350,Chenin Blanc:350|South African collection
Kanonkop|Kadette Cape Blend:650|South African collection
Beyerskloof|Pinotage:500|South African collection
Boschendal|Blanc de Noir:450|South African collection
#Sparkling wine|bubbly
J.C. Le Roux|Le Domaine:450,La Chanson:450|South African collection
#Rum|amber
Bacardi|Carta Blanca:900
Captain Morgan|Spiced Gold:800
Bumbu|Original:1800,XO:2500
#Beer|pack|6 × 355 ml
Corona|Extra:300
#Beer|pack|6 × 330 ml
Heineken|:280,Silver:300
Stella Artois|:300
Castle|Lite:250,Lager:220,Milk Stout:250|South African collection
Carling|Black Label:220|South African collection
Flying Fish|:250
Amstel|Lager:250
#Cider|pack|6 × 330 ml
Savanna|Dry:280,Light:280,Angry Lemon:300,Chilled Chilli:300|South African collection
Hunter's|Dry:250,Gold:250,Extreme:280|South African collection
Strongbow|Gold Apple:280
#Beer|pack|6 × 440 ml
Windhoek|Draught:300
#Ready-to-drink|pack|6 × 275 ml
Brutal Fruit|Ruby Apple:280,Strawberry:280
Bernini|Blush:280
Smirnoff|Spin:250,Storm:280
#Ready-to-drink|pack|6 × 330 ml
Black Crown|Gin & Tonic:280
Belgravia|Gin & Dry Lemon:280,Gin & Pink Tonic:280
Gordon's|Gin & Tonic:280
#Ready-to-drink|pack|6 × 300 ml
Brutal Fruit|Litchi Sèche:280|South African collection
#Ready-to-drink|clear|1 × 275 ml
Ice Tropez|:150
#Energy drinks|can|6 × 250 ml|yes
Red Bull|Original:300,Sugarfree:300,Watermelon:300
#Mixers|can|6 × 300 ml|yes
Coca-Cola|:180|coke
Coke|Zero:180
Sprite|:180
Fanta|Orange:180,Grape:180
Stoney|Ginger Beer:180
Sparletta|Cream Soda:180
#Mixers|can|6 × 200 ml|yes
Schweppes|Lemonade:180,Tonic:180,Dry Lemon:180,Ginger Ale:180,Soda Water:180,Indian Tonic No Sugar:180
#Mixers|pack|6 × 275 ml|yes
Appletiser|Apple:240
Grapetiser|Red Grape:240
#Mixers|can|6 × 250 ml|yes
Fitch & Leedes|Pink Tonic:210,Indian Tonic:210,Bitter Lemon:210,Ginger Ale:210|South African collection
#Energy drinks|can|6 × 500 ml|yes
Monster|Original:300,Ultra White:300
#Cordials|clear|750 ml|yes
Rose’s|Lime:150,Passion Fruit:150,Blueberry:150
#Juice|juice|1 L|yes
Cranberry|Juice:100
Orange|Juice:100
Pineapple|Juice:100
Mango|Juice:100
Apple|Juice:100
Guava|Juice:100
#Water|water|6 × 500 ml|yes
Still water|:120
Sparkling water|:150
Valpré|Still:150,Sparkling:170|South African collection
aQuellé|Lemon:150,Naartjie:150|South African collection
#Alcohol-free|pack|6 × 330 ml|yes
Heineken|0.0:250
Savanna|Non-Alcoholic:250
Castle|Free:240|South African collection
#Essentials|ice|1 bucket|yes
Ice bucket|:100
#Essentials|citrus|1 platter|yes
Lemon and lime|Platter:100
`
export function catalogue() {
  let group,
    products = []
  for (const row of rows.trim().split('\n')) {
    if (row.startsWith('#')) {
      group = row.slice(1).split('|')
      continue
    }
    const [category, style, unit = '750 ml', free] = group
    const [brand, variants, keywords = ''] = row.split('|')
    for (const pair of variants.split(',')) {
      const [variant, price] = pair.split(':')
      const featured = [
        'Don Julio Reposado',
        'Martell Blue Swift',
        'Moët & Chandon Brut Impérial',
        'Hennessy VS',
        'Clase Azul Reposado',
        'Don Julio 1942',
        'Billiato',
        'Savanna Dry',
        'Red Bull Original',
        'Still water',
      ].indexOf((brand + ' ' + variant).trim())
      products.push([
        brand,
        variant,
        category,
        unit,
        Number(price) * 100,
        +!!free,
        featured < 0 ? 0 : 100 - featured,
        keywords,
        style,
      ])
    }
  }
  return products
}
