import type { Language } from './languages';

interface PersonText {
  trade: string;
  line: string;
}

const PEOPLE_TEXTS: Record<Language, Record<string, PersonText>> = {
  gl: {
    maruxa: { trade: 'A pataqueira', line: 'Ten as patacas ao lume dende as once.' },
    dorinda: { trade: 'A meiga', line: 'Non cre nos atallos. Pero habelos, hainos.' },
    suso: { trade: 'O percebeiro', line: 'Se espera pola marea, xa non chega.' },
    carmina: { trade: 'A muiñeira', line: 'Un punto máis e marcha. Dixo hai tres puntos.' },
    pura: { trade: 'A peixeira da lonxa', line: 'O peixe está fresco. Ela, menos.' },
    anxo: { trade: 'O gaiteiro', line: 'Só afina un momentiño.' },
  },
  es: {
    maruxa: { trade: 'La patatera', line: 'Tiene las patatas al fuego desde las once.' },
    dorinda: { trade: 'La meiga', line: 'No cree en los atajos. Pero haberlos, haylos.' },
    suso: { trade: 'El percebero', line: 'Si espera a la marea, ya no llega.' },
    carmina: { trade: 'La muiñeira', line: 'Un baile más y se marcha. Lo dijo hace tres bailes.' },
    pura: { trade: 'La pescadera de la lonja', line: 'El pescado está fresco. Ella, menos.' },
    anxo: { trade: 'El gaitero', line: 'Solo afina un momentito.' },
  },
  en: {
    maruxa: { trade: 'The potato grower', line: 'Her potatoes have been on the stove since eleven.' },
    dorinda: { trade: 'The witch', line: "She doesn't believe in shortcuts. But they exist." },
    suso: { trade: 'The barnacle picker', line: "If he waits for the tide, he'll never make it." },
    carmina: { trade: 'The mill dancer', line: 'One more dance and she leaves. That was three dances ago.' },
    pura: { trade: 'The fishmonger', line: 'The fish is fresh. She is less so.' },
    anxo: { trade: 'The piper', line: 'Just tuning up for a second.' },
  },
};

const PIECES: Record<Language, Record<string, string>> = {
  gl: {
    'head.straw': 'Sombreiro de palla',
    'head.witch': 'Sombreiro de meiga',
    'head.beanie': 'Gorro mariñeiro',
    'head.kerchief': 'Pano',
    'head.bun': 'Moño con lapis',
    'head.monteira': 'Monteira',
    'body.farmer': 'Mandil e cadros',
    'body.witch': 'Capa de meiga',
    'body.neoprene': 'Neopreno',
    'body.miller': 'Dengue e saia',
    'body.fishwife': 'Mandil da lonxa',
    'body.piper': 'Chaleco e faixa',
    'extra.potatoes': 'Saco de patacas',
    'extra.lantern': 'Farol respondón',
    'extra.barnacles': 'Rede de percebes',
    'extra.sieve': 'Peneira',
    'extra.fish': 'Peixe do día',
    'extra.bagpipe': 'Gaita',
    'shoes.clogs': 'Zocas',
    'shoes.boots': 'Botas',
    'shoes.booties': 'Escarpíns',
    'shoes.slippers': 'Zapatillas',
    'shoes.wellies': 'Botas de auga',
    'shoes.gaiters': 'Polainas',
    'thread.wool': 'Lá',
    'thread.net': 'Rede',
    'thread.rope': 'Corda de barco',
    'thread.corn': 'Grans de millo',
  },
  es: {
    'head.straw': 'Sombrero de paja',
    'head.witch': 'Sombrero de meiga',
    'head.beanie': 'Gorro marinero',
    'head.kerchief': 'Pañuelo',
    'head.bun': 'Moño con lápiz',
    'head.monteira': 'Montera',
    'body.farmer': 'Mandil y cuadros',
    'body.witch': 'Capa de meiga',
    'body.neoprene': 'Neopreno',
    'body.miller': 'Dengue y falda',
    'body.fishwife': 'Mandil de la lonja',
    'body.piper': 'Chaleco y faja',
    'extra.potatoes': 'Saco de patatas',
    'extra.lantern': 'Farol respondón',
    'extra.barnacles': 'Red de percebes',
    'extra.sieve': 'Cedazo',
    'extra.fish': 'Pescado del día',
    'extra.bagpipe': 'Gaita',
    'shoes.clogs': 'Zuecos',
    'shoes.boots': 'Botas',
    'shoes.booties': 'Escarpines',
    'shoes.slippers': 'Zapatillas',
    'shoes.wellies': 'Botas de agua',
    'shoes.gaiters': 'Polainas',
    'thread.wool': 'Lana',
    'thread.net': 'Red',
    'thread.rope': 'Cuerda de barco',
    'thread.corn': 'Granos de maíz',
  },
  en: {
    'head.straw': 'Straw hat',
    'head.witch': "Witch's hat",
    'head.beanie': "Sailor's beanie",
    'head.kerchief': 'Headscarf',
    'head.bun': 'Bun with a pencil',
    'head.monteira': 'Velvet cap',
    'body.farmer': 'Apron and checks',
    'body.witch': "Witch's cape",
    'body.neoprene': 'Wetsuit',
    'body.miller': 'Shawl and skirt',
    'body.fishwife': 'Fish market apron',
    'body.piper': 'Waistcoat and sash',
    'extra.potatoes': 'Sack of potatoes',
    'extra.lantern': 'Cheeky lantern',
    'extra.barnacles': 'Net of barnacles',
    'extra.sieve': 'Flour sieve',
    'extra.fish': 'Catch of the day',
    'extra.bagpipe': 'Bagpipes',
    'shoes.clogs': 'Clogs',
    'shoes.boots': 'Boots',
    'shoes.booties': 'Wetsuit boots',
    'shoes.slippers': 'Dance slippers',
    'shoes.wellies': 'Wellies',
    'shoes.gaiters': 'Gaiters',
    'thread.wool': 'Wool',
    'thread.net': 'Net',
    'thread.rope': "Ship's rope",
    'thread.corn': 'Corn kernels',
  },
};

export function personText(id: string, language: Language, trade = ''): PersonText {
  return Object.hasOwn(PEOPLE_TEXTS[language], id) ? PEOPLE_TEXTS[language][id] : { trade, line: '' };
}

export function pieceName(slot: string, id: string, language: Language): string {
  return PIECES[language][`${slot}.${id}`] ?? id.charAt(0).toUpperCase() + id.slice(1);
}
