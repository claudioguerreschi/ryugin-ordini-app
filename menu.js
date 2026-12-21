/* Dizionario piatti Ryu Gin (numeri 1..204) e categorie */
'use strict';

const MENU = {
  '1': 'EDAMAME',
  '2': 'HARUMAKI',
  '3': 'INVOLTINO PRIMAVERA',
  '4': 'EBI STICK',
  '5': 'GOMEWAKAME',
  '6': 'GYOZA',
  '7': 'SHAOMAI',
  '8': 'VEGE GYOZA',
  '10': 'TARTAR DI SALMONE',
  '12': 'SALMONE SU',
  '13': 'TAKO SU',
  '14': 'EBI SU',
  '16': 'TOFU FRESCO',
  '17': 'TOFU FRITTO',
  '18': 'PANE CINESE',
  '19': 'CROCCHETTA DI PATATE CON MAIS',
  '20': 'ONIGHIRI BIANCO',
  '21': 'ONIGHIRI BLACK',
  '22': 'PATATINE FRITTE',
  '23': 'NUVOLE DI DRAGO',
  '25': 'INSALATA CON PESCE MISTO',
  '26': 'INSALATA CON SALMONE',
  '27': 'INSALATA CON GAMBERI',
  '28': 'INSALATA CON MAIS E CAROTE',
  '29': 'ZUPPA DI MISO',
  '30': 'ZUPPA DI POLLO E MAIS',
  '31': 'ZUPPA AGRO PICCANTE',
  '32': 'ZUPPA DI MARE',
  '33': 'SAKE nighiri',
  '34': 'MAGURO nighiri',
  '35': 'SUZUKI nighiri',
  '37': 'EBITEN nighiri',
  '38': 'SALMONE FLAMBÉ nighiri',
  '39': 'SALMONE MANDORLE nighiri',
  '42': 'EBI nighiri',
  '43': 'SASHIMI DI SALMONE',
  '47': 'SUSHI E SASHIMI MISTO',
  '48': 'SUSHI MISTO PICCOLO',
  '49': 'SUSHI MISTO MEDIO',
  '50': 'BARCA PER 1',
  '51': 'BARCA PER 2',
  '52': 'BARCA PER 3',
  '53': 'BARCA PER 4',
  '54': 'GUNKAN SALMONE',
  '56': 'GUNKAN PHILADELPHIA',
  '57': 'GUNKAN GAMBERO',
  '60': 'GUNKAN FLAMBÉ',
  '61': 'GUNKAN TOBICO',
  '64': 'TEMAKI SAKE',
  '65': 'TEMAKI TUNA',
  '67': 'TEMAKI SALMONE PICCANTE',
  '68': 'TEMAKI TONNO PICCANTE',
  '69': 'TEMAKI EBITEN',
  '70': 'TEMAKI SOIA EBITEN',
  '71': 'TEMAKI SOIA TONNO COTTO',
  '72': 'TEMAKI SOIA MIURA MANDORLE',
  '73': 'SAKE HOSOMAKI',
  '74': 'HOSOMAKI TEKA',
  '75': 'AVOCADO HOSOMAKI',
  '76': 'HOSOMAKI KAPA',
  '77': 'HOSOMAKI EBITEN',
  '78': 'HOSOMAKI SOIA MANGO',
  '79': 'HOSOMAKI AVOCADO',
  '80': 'HOSOMAKI FRITTO',
  '81': 'HOSOMAKI SPICY SALMON',
  '82': 'HOSOMAKI MANGO',
  '83': 'HOSOMAKI FRAGOLA',
  '84': 'URA. CALIFORNIA',
  '85': 'URA. SALMONE E AVOCADO',
  '86': 'URA. TONNO E AVOCADO',
  '87': 'URA. SALMONE PICCANTE',
  '88': 'URA. TONNO PICCANTE',
  '89': 'URA. PHILADELPHIA',
  '90': 'URA. PHILADELPHIA FRITTO',
  '91': 'URA. FRESH SALMON',
  '92': 'URA. MIURA',
  '93': 'URA. TONNO COTTO',
  '94': 'URA. EBITEN',
  '95': 'URA. TEMPURA',
  '96': 'EBITEN SPECIALE',
  '98': 'URA. VEGETARIANO',
  '100': 'TIGER ROLL',
  '102': 'DOLCE ROLL',
  '104': 'IBIZA ROLL',
  '110': 'RYUGIN BLACK',
  '111': 'CHEESE BLACK',
  '112': 'EBITEN BLACK',
  '113': 'MIURA BLACK',
  '114': 'MIURA MANDORLE',
  '116': 'TIGER FLAMBÉ',
  '117': 'VEGANO VENERE',
  '119': 'TIGER VENERE',
  '121': 'FUTO. CALIFORNIA',
  '122': 'FUTO. EBITEN',
  '123': 'FUTO. FRITTO',
  '124': 'FUTO. AGEMAKI',
  '125': 'CARPACCIO DI SALMONE',
  '131': 'SALMONE TATAKI',
  '135': 'SALMONE CHIRASHI',
  '136': 'CHIRASHI MISTO',
  '137': 'CHIRASHI MISTO FLAMBÉ',
  '138': 'POKE VENERE',
  '139': 'POKE SALMONE',
  '140': 'GOHAN',
  '141': 'RISO ALLA CANTONESE',
  '142': 'RISO PECHINESE',
  '143': 'RISO CON POLLO',
  '144': 'RISO CON GAMBERI E VERDURE',
  '145': 'RISO CON SALMONE E VERDURE',
  '146': 'RISO CON VERDURE',
  '147': 'YAKI UDON PICCANTE POLLO',
  '148': 'YAKI UDON GAMBERI',
  '149': 'YAKI SOBA GAMBERI',
  '150': 'SPAGHETTI SOIA PICCANTE MAIALE',
  '151': 'SPAGHETTI SOIA GAMBERI',
  '152': 'SPAGHETTI RISO GAMBERI',
  '153': 'SPAGHETTI RISO MANZO',
  '154': 'GNOCCHI RISO GAMBERI',
  '155': 'SPAGHETTI AL POMODORO',
  '156': 'SPAGHETTI POMODORO GAMBERI',
  '157': 'PASTA BIANCA OLIO E GRANO',
  '158': 'TEMPURA UDON',
  '159': 'NABE UDON',
  '162': 'SPIEDINI DI GAMBERI',
  '163': 'SALMONE ALLA PIASTRA',
  '166': 'SPIEDINI DI SEPPIE',
  '167': 'SPIEDINI DI POLLO',
  '169': 'POLLO ALLA PIASTRA',
  '170': 'TEMPURA MISTA',
  '171': 'TEMPURA DI GAMBERI',
  '172': 'TEMPURA DI VERDURE',
  '173': 'EBI FRAI',
  '174': 'CALAMARI FRITTI',
  '175': 'POLLO FRITTO',
  '176': 'CHELE DI GRANCHIO FRITTE',
  '177': 'COTOLETTA DI MAIALE',
  '178': 'POLLO CON MANDORLE',
  '179': 'POLLO PICCANTE',
  '180': 'POLLO CON VERDURE',
  '181': 'POLLO AL CURRY',
  '182': 'POLLO AGRODOLCE',
  '183': 'POLLO CON PATATE',
  '184': 'POLLO AL LIMONE',
  '185': 'GAMBERI CON VERDURE',
  '186': 'GAMBERI PICCANTE',
  '187': 'GAMBERI SALE PEPE',
  '188': 'GAMBERI AL LIMONE',
  '189': 'GAMBERI AL CURRY',
  '190': 'GAMBERI AGRODOLCE',
  '191': 'MANZO CON VERDURE',
  '192': 'MANZO ZENZERO E CIPOLLA',
  '193': 'MANZO PICCANTE',
  '194': 'SEPPIA PICCANTE',
  '195': 'MAIALE PICCANTE',
  '196': 'MAIALE AGRODOLCE',
  '197': 'GERMOGLI DI SOIA',
  '198': 'VERDURE MISTE SALTATE',
  '199': 'VERDURE CINESI SALTATE',
  '200': 'POLLO CON FUNGHI E BAMBU',
  '201': 'GAMBERI CON FUNGHI E BAMBU',
  '202': 'MANZO CON FUNGHI E BAMBU',
  '203': 'CAVOLFIORE IN PADELLA',
  '204': 'VERZA CINESE IN PADELLA'
};

/* Piatti senza foto nel menu originale (mostrano segnaposto elegante) */
const MENU_NO_IMAGE = new Set(['51', '52', '53']);

/* Limiti massimi per persona dal menu pranzo (pallino rosso = max 1 a persona) */
const MENU_MAX_QTY = {
  '10': 1,
  '34': 1,
  '37': 1,
  '43': 1,
  '57': 1,
  '60': 1,
  '61': 1,
  '78': 1,
  '82': 1,
  '83': 1,
  '102': 1,
  '104': 1,
  '110': 1,
  '116': 1,
  '119': 1,
  '125': 1,
  '131': 1,
  '162': 1,
  '163': 1
};

function getDishMaxQty(raw) {
  const k = normalizeDishNum(raw);
  return (k && MENU_MAX_QTY[k]) ? MENU_MAX_QTY[k] : 99;
}

const MENU_CATEGORIES = [
  { id: 'tutti', label: 'Tutti', min: 1, max: 204 },
  { id: 'antipasti', label: 'Antipasti', min: 1, max: 23 },
  { id: 'insalate-zuppe', label: 'Insalate e Zuppe', min: 25, max: 32 },
  { id: 'nighiri-sashimi', label: 'Nighiri e Sashimi', min: 33, max: 43 },
  { id: 'barche-misti', label: 'Barche e Misti', min: 47, max: 53 },
  { id: 'gunkan', label: 'Gunkan', min: 54, max: 61 },
  { id: 'temaki', label: 'Temaki', min: 64, max: 72 },
  { id: 'hosomaki', label: 'Hosomaki', min: 73, max: 83 },
  { id: 'uramaki', label: 'Uramaki', min: 84, max: 98 },
  { id: 'roll-speciali', label: 'Roll Speciali', min: 100, max: 119 },
  { id: 'futomaki-crudi', label: 'Futomaki e Crudi', min: 121, max: 139 },
  { id: 'riso-primi', label: 'Riso e Primi', min: 140, max: 159 },
  { id: 'piastra-fritti', label: 'Piastra e Fritti', min: 162, max: 177 },
  { id: 'secondi-contorni', label: 'Secondi e Contorni', min: 178, max: 204 }
];

function normalizeDishNum(raw) {
  const n = parseInt(String(raw || '').trim(), 10);
  if (!Number.isFinite(n) || n <= 0) return '';
  return String(n);
}

function getDishName(raw) {
  const k = normalizeDishNum(raw);
  return k ? (MENU[k] || '') : '';
}

function getDishImagePath(raw) {
  const k = normalizeDishNum(raw);
  if (!k || MENU_NO_IMAGE.has(k) || !MENU[k]) return '';
  return './img/' + k.padStart(3, '0') + '.jpg';
}

function getDishCategory(numInt) {
  for (let i = 1; i < MENU_CATEGORIES.length; i++) {
    const c = MENU_CATEGORIES[i];
    if (numInt >= c.min && numInt <= c.max) return c.id;
  }
  return 'tutti';
}

function normalizeSearchText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const MENU_LIST = Object.keys(MENU)
  .map(function (k) {
    const numInt = parseInt(k, 10);
    return {
      num: k,
      numInt: numInt,
      pad: k.padStart(3, '0'),
      name: MENU[k],
      search: normalizeSearchText(k + ' ' + k.padStart(3, '0') + ' ' + MENU[k]),
      category: getDishCategory(numInt),
      img: getDishImagePath(k),
      maxQty: getDishMaxQty(k)
    };
  })
  .sort(function (a, b) {
    return a.numInt - b.numInt;
  });
