import type { Language } from './languages';

export const NEIGHBOUR_IDS = [
  'xabaril',
  'cans',
  'herminia',
  'peliqueiro',
  'chelo',
  'centola',
  'polbo',
  'necoras',
  'berberechos',
  'percebes',
  'navallas',
  'balbina',
  'remedios',
  'fuco',
  'moncho',
  'pementos',
  'lector',
  'farruco',
  'quico',
] as const;

export type NeighbourId = (typeof NEIGHBOUR_IDS)[number];

export interface NeighbourText {
  name: string;
  line: string;
  how: string;
  hint: string;
  hit: string;
}

const gl: Record<NeighbourId, NeighbourText> = {
  xabaril: {
    name: 'O xabaril turista',
    line: 'Só quere que lle fagas unha foto.',
    how: 'Corre e dobra esquinas: déixate se saes da súa zona ou se te perde de vista. Se levas unha castaña quente, lánzalla con Usar, aínda que o leves detrás.',
    hint: 'Vén detrás!',
    hit: 'Pilloute o xabaril!',
  },
  cans: {
    name: 'Os cans do pobo',
    line: 'Non fan nada. Ao pantalón, si.',
    how: 'Sae da súa zona. Se che morden o pantalón, preme Usar tres veces para berrar «Pasa, can!». Se berras xusto cando chegan, sentan.',
    hint: 'Bérralles: Pasa, can!',
    hit: 'Mordéronche o pantalón!',
  },
  herminia: {
    name: 'A señora Herminia',
    line: 'Coñece a túa familia mellor ca ti.',
    how: 'Ao pasar pola súa cadeira, preme Usar para saudala e sairás máis rápido. Se non saúdas, engánchate co caxato.',
    hint: 'Saúda, que non custa!',
    hit: 'E ti, de quen ves sendo?',
  },
  peliqueiro: {
    name: 'O peliqueiro',
    line: 'Veu de Laza ver o mar. Aquí manda el.',
    how: 'Cando soen as chocas, apártate a unha bocacalle. Se te colle, corres diante del: nun cruce, empuxa cara a un lado para escapar.',
    hint: 'Vén o peliqueiro: aparta!',
    hit: 'Corre, que te leva!',
  },
  chelo: {
    name: 'Chelo e a súa furgoneta',
    line: 'Peixe fresco a domicilio, queiras ou non.',
    how: 'De fronte, apártate a unha bocacalle. Detrás dela vas seguro: case todo se aparta ao seu paso.',
    hint: 'Vén a furgoneta: aparta!',
    hit: 'Levaches a oferta do día!',
  },
  centola: {
    name: 'A centola',
    line: 'Érguese para estirar as costas, sen présa ningunha.',
    how: 'Pasa por debaixo mentres está de pé. Se lle tremen os xeonllos, vai sentar.',
    hint: 'Pasa por debaixo!',
    hit: 'Sentou enriba de ti!',
  },
  polbo: {
    name: 'O polbo',
    line: 'Dorme cun ollo tapado. Só un.',
    how: 'Móvete mentres dorme e queda quieto cando abre o ollo. No aire tamén te ve.',
    hint: 'Se te mira, quieto!',
    hit: 'Pilloute o polbo!',
  },
  necoras: {
    name: 'As nécoras',
    line: 'Desfilan coma unha banda. A última vai a contrapaso.',
    how: 'Agarda a que baixen as pinzas e salta por riba.',
    hint: 'Pinzas abaixo: salta!',
    hit: 'Beliscáronte as nécoras!',
  },
  berberechos: {
    name: 'Os berberechos',
    line: 'Pequenos, pero con moito carácter.',
    how: 'Crúzaos a saltos, sen parar. Se andas, afúndeste e acaban mordendo.',
    hint: 'Salta sen parar!',
    hit: 'Mordéronte os berberechos!',
  },
  percebes: {
    name: 'Os percebes e a onda',
    line: 'Un coro de rexoubeiros pegado á rocha.',
    how: 'Cando se agochan, vén a onda. Agarda fóra do seu tramo e pasa xusto detrás dela: non se pode saltar.',
    hint: 'Agóchanse? Vén a onda!',
    hit: 'Levoute a onda!',
  },
  navallas: {
    name: 'As navallas',
    line: 'Saen, míranse e baixan con vergoña.',
    how: 'Se hai burbullas, están a piques de saír. Sáltaas ou agarda a que baixen.',
    hint: 'Burbullas? Salta!',
    hit: 'Picáronte as navallas!',
  },
  balbina: {
    name: 'Balbina, a muiñeira',
    line: 'Sácate a bailar sen preguntar.',
    how: 'Pasa cando pare de xirar. Se te colle, déixate unha casa adiante ou atrás: no primeiro xiro empuxa cara a un lado e no segundo, cara ao outro.',
    hint: 'Pasa cando pare',
    hit: 'Tócache bailar!',
  },
  remedios: {
    name: 'Remedios, a panadeira',
    line: 'Ninguén marcha de aquí sen comer.',
    how: 'Agardar a que meta a pa é seguro. Saltar por riba coa pa fóra dáche un bolo quente para lanzar.',
    hint: 'Salta e colle o bolo',
    hit: 'Levaches coa pa!',
  },
  fuco: {
    name: 'Fuco, o percebeiro',
    line: 'Traballa coas aletas postas. Tamén na rúa.',
    how: 'A corda do rancaño ténsase dúas veces e descansa. Sáltaa as dúas ou pasa na pausa longa.',
    hint: 'Dúas veces e para',
    hit: 'Enleácheste na corda!',
  },
  moncho: {
    name: 'Moncho o da escada',
    line: 'Xira a saudar e non se decata de nada.',
    how: 'A escada varre todo o paso. Se vai baixa, sáltaa. Se vai alta, agarda a que pase.',
    hint: 'Moncho, a escada!',
    hit: 'Moncho, home!',
  },
  pementos: {
    name: 'Os pementos',
    line: 'Uns pican e outros non.',
    how: 'O que pica ponse vermello e bota lume. Pasa cando se apague: non se pode saltar.',
    hint: 'Agarda a que se apague!',
    hit: 'Este picaba!',
  },
  lector: {
    name: 'O lector de prezos',
    line: 'Todo ten prezo. Ti, de oferta.',
    how: 'Se hai un raio baixo, sáltao. Se hai dous, agarda a que se apaguen.',
    hint: 'Un raio, salta. Dous, agarda.',
    hit: 'Bip! De oferta!',
  },
  farruco: {
    name: 'Farruco, o gaiteiro',
    line: 'Nunca acaba a peza: falta o mellor.',
    how: 'Preme Usar ao seu carón. Pedirllo cústache un bailiño; a cambio, mentres toca, os de arredor bailan e non fan dano. Nin o peliqueiro nin a furgoneta paran. Tamén lles serve aos rivais.',
    hint: 'Pídelle que toque!',
    hit: 'Falta o mellor!',
  },
  quico: {
    name: 'Quico o Sabido',
    line: 'Sábeo todo. E se non, dío igual.',
    how: 'Se sinala moi seguro, equivócase. Se dubida, acerta. Fíxate en como o di.',
    hint: 'Quen dubida, acerta',
    hit: 'Díxencho eu',
  },
};

const es: Record<NeighbourId, NeighbourText> = {
  xabaril: {
    name: 'El jabalí turista',
    line: 'Solo quiere que le hagas una foto.',
    how: 'Corre y dobla esquinas: te deja si sales de su zona o si te pierde de vista. Si llevas una castaña caliente, lánzasela con Usar, aunque lo lleves detrás.',
    hint: '¡Viene detrás!',
    hit: '¡Te pilló el jabalí!',
  },
  cans: {
    name: 'Los perros del pueblo',
    line: 'No hacen nada. Al pantalón, sí.',
    how: 'Sal de su zona. Si te muerden el pantalón, pulsa Usar tres veces para gritar «Pasa, can!». Si gritas justo cuando llegan, se sientan.',
    hint: 'Grítales: Pasa, can!',
    hit: '¡Te mordieron el pantalón!',
  },
  herminia: {
    name: 'La señora Herminia',
    line: 'Conoce a tu familia mejor que tú.',
    how: 'Al pasar por su silla, pulsa Usar para saludarla y saldrás más rápido. Si no saludas, te engancha con el bastón.',
    hint: '¡Saluda, que no cuesta!',
    hit: 'Y tú, ¿de quién eres?',
  },
  peliqueiro: {
    name: 'El peliqueiro',
    line: 'Vino de Laza a ver el mar. Aquí manda él.',
    how: 'Cuando suenen los cencerros, apártate a una bocacalle. Si te coge, corres delante de él: en un cruce, empuja hacia un lado para escapar.',
    hint: 'Viene el peliqueiro: ¡aparta!',
    hit: '¡Corre, que te lleva!',
  },
  chelo: {
    name: 'Chelo y su furgoneta',
    line: 'Pescado fresco a domicilio, quieras o no.',
    how: 'De frente, apártate a una bocacalle. Detrás de ella vas seguro: casi todo se aparta a su paso.',
    hint: 'Viene la furgoneta: ¡aparta!',
    hit: '¡Te llevas la oferta del día!',
  },
  centola: {
    name: 'El centollo',
    line: 'Se levanta para estirar la espalda, sin ninguna prisa.',
    how: 'Pasa por debajo mientras está de pie. Si le tiemblan las rodillas, se va a sentar.',
    hint: '¡Pasa por debajo!',
    hit: '¡Se te sentó encima!',
  },
  polbo: {
    name: 'El pulpo',
    line: 'Duerme con un ojo tapado. Solo uno.',
    how: 'Muévete mientras duerme y quédate quieto cuando abra el ojo. En el aire también te ve.',
    hint: 'Si te mira, ¡quieto!',
    hit: '¡Te pilló el pulpo!',
  },
  necoras: {
    name: 'Las nécoras',
    line: 'Desfilan como una banda. La última va a contrapaso.',
    how: 'Espera a que bajen las pinzas y salta por encima.',
    hint: 'Pinzas abajo: ¡salta!',
    hit: '¡Te pellizcaron las nécoras!',
  },
  berberechos: {
    name: 'Los berberechos',
    line: 'Pequeños, pero con mucho carácter.',
    how: 'Crúzalos a saltos, sin parar. Si andas, te hundes y acaban mordiendo.',
    hint: '¡Salta sin parar!',
    hit: '¡Te mordieron los berberechos!',
  },
  percebes: {
    name: 'Los percebes y la ola',
    line: 'Un coro de cotillas pegado a la roca.',
    how: 'Cuando se esconden, viene la ola. Espera fuera de su tramo y pasa justo detrás de ella: no se puede saltar.',
    hint: '¿Se esconden? ¡Viene la ola!',
    hit: '¡Te llevó la ola!',
  },
  navallas: {
    name: 'Las navajas',
    line: 'Salen, se miran y bajan con vergüenza.',
    how: 'Si hay burbujas, están a punto de salir. Sáltalas o espera a que bajen.',
    hint: '¿Burbujas? ¡Salta!',
    hit: '¡Te pincharon las navajas!',
  },
  balbina: {
    name: 'Balbina, la molinera',
    line: 'Te saca a bailar sin preguntar.',
    how: 'Pasa cuando pare de girar. Si te coge, te deja una casilla adelante o atrás: en el primer giro empuja hacia un lado y en el segundo, hacia el otro.',
    hint: 'Pasa cuando pare',
    hit: '¡Te toca bailar!',
  },
  remedios: {
    name: 'Remedios, la panadera',
    line: 'De aquí nadie se marcha sin comer.',
    how: 'Esperar a que meta la pala es seguro. Saltar por encima con la pala fuera te da un bollo caliente para lanzar.',
    hint: 'Salta y coge el bollo',
    hit: '¡Te dio con la pala!',
  },
  fuco: {
    name: 'Fuco, el percebero',
    line: 'Trabaja con las aletas puestas. También en la calle.',
    how: 'La cuerda del rancaño (la rasqueta) se tensa dos veces y descansa. Sáltala las dos o pasa en la pausa larga.',
    hint: 'Dos veces y para',
    hit: '¡Te liaste en la cuerda!',
  },
  moncho: {
    name: 'Moncho el de la escalera',
    line: 'Se gira a saludar y no se entera de nada.',
    how: 'La escalera barre todo el paso. Si va baja, sáltala. Si va alta, espera a que pase.',
    hint: '¡Moncho, la escalera!',
    hit: '¡Moncho, hombre!',
  },
  pementos: {
    name: 'Los pimientos',
    line: 'Unos pican y otros no.',
    how: 'El que pica se pone rojo y echa fuego. Pasa cuando se apague: no se puede saltar.',
    hint: '¡Espera a que se apague!',
    hit: '¡Este picaba!',
  },
  lector: {
    name: 'El lector de precios',
    line: 'Todo tiene un precio. Tú, de oferta.',
    how: 'Si hay un rayo bajo, sáltalo. Si hay dos, espera a que se apaguen.',
    hint: 'Un rayo, salta. Dos, espera.',
    hit: '¡Bip! ¡De oferta!',
  },
  farruco: {
    name: 'Farruco, el gaitero',
    line: 'Nunca acaba la pieza: falta lo mejor.',
    how: 'Pulsa Usar a su lado. Pedírselo te cuesta un bailecito; a cambio, mientras toca, los de alrededor bailan y no hacen daño. Ni el peliqueiro ni la furgoneta paran. También les sirve a los rivales.',
    hint: '¡Pídele que toque!',
    hit: '¡Falta lo mejor!',
  },
  quico: {
    name: 'Quico el Enterado',
    line: 'Lo sabe todo. Y si no, lo dice igual.',
    how: 'Si señala muy seguro, se equivoca. Si duda, acierta. Fíjate en cómo lo dice.',
    hint: 'Quien duda, acierta',
    hit: 'Te lo dije yo',
  },
};

const en: Record<NeighbourId, NeighbourText> = {
  xabaril: {
    name: 'The tourist boar',
    line: 'All it wants is a photo with you.',
    how: 'Run and turn corners: it gives up if you leave its patch or it loses sight of you. If you carry a hot chestnut, throw it with Use, even if it is behind you.',
    hint: "It's behind you!",
    hit: 'The boar got you!',
  },
  cans: {
    name: 'The village dogs',
    line: "They won't hurt you. Your trousers, maybe.",
    how: 'Leave their patch. If they bite your trousers, press Use three times to shout «Pasa, can!». Shout just as they arrive and they sit down.',
    hint: 'Shout: Pasa, can!',
    hit: 'They got your trousers!',
  },
  herminia: {
    name: 'Mrs Herminia',
    line: 'She knows your family better than you do.',
    how: "Press Use as you pass her chair to say hello and you'll leave faster. If you don't, she hooks you with her stick.",
    hint: "Say hello, it's free!",
    hit: 'And whose child are you?',
  },
  peliqueiro: {
    name: 'The peliqueiro',
    line: 'Came from Laza to see the sea. He is in charge here.',
    how: 'When the cowbells ring, step into a side street. If he catches you, you run ahead of him: at a crossing, push sideways to break free.',
    hint: 'Peliqueiro coming: step aside!',
    hit: "Run, he's got you going!",
  },
  chelo: {
    name: 'Chelo and her van',
    line: 'Fresh fish to your door, like it or not.',
    how: "Head-on, step into a side street. Behind her you're safe: almost everything makes way for her.",
    hint: 'Van coming: step aside!',
    hit: 'Hit by the deal of the day!',
  },
  centola: {
    name: 'The spider crab',
    line: 'Gets up to stretch its back, in no hurry at all.',
    how: 'Go underneath while it stands. If its knees tremble, it is about to sit.',
    hint: 'Go underneath!',
    hit: 'It sat on you!',
  },
  polbo: {
    name: 'The octopus',
    line: 'Sleeps with one eye covered. Just the one.',
    how: 'Move while it sleeps and freeze when the eye opens. It can see you in the air too.',
    hint: 'If it looks, freeze!',
    hit: 'The octopus got you!',
  },
  necoras: {
    name: 'The velvet crabs',
    line: 'They march like a band. The last one is always off beat.',
    how: 'Wait for the claws to go down and jump over.',
    hint: 'Claws down: jump!',
    hit: 'Pinched by the crabs!',
  },
  berberechos: {
    name: 'The cockles',
    line: 'Small, but full of character.',
    how: 'Cross them hopping, without a pause. If you walk you sink, and they end up biting.',
    hint: 'Keep hopping!',
    hit: 'Bitten by the cockles!',
  },
  percebes: {
    name: 'The barnacles and the wave',
    line: 'A choir of gossips stuck to the rock.',
    how: 'When they hide, the wave is coming. Wait outside their stretch and go right behind it: it cannot be jumped.',
    hint: "They're hiding? Wave coming!",
    hit: 'The wave took you!',
  },
  navallas: {
    name: 'The razor clams',
    line: 'They pop up, look at each other and go down blushing.',
    how: 'Bubbles mean they are about to pop up. Jump over them or wait for them to go down.',
    hint: 'Bubbles? Jump!',
    hit: 'Poked by the clams!',
  },
  balbina: {
    name: 'Balbina the miller',
    line: 'She takes you dancing without asking.',
    how: 'Go when she stops spinning. If she catches you, she drops you one square ahead or back: her first spin pushes one way and her second, the other.',
    hint: 'Go when she stops',
    hit: 'Your turn to dance!',
  },
  remedios: {
    name: 'Remedios the baker',
    line: 'Nobody leaves without eating.',
    how: 'Waiting for the peel to go in is safe. Jumping over it while it is out gets you a hot loaf to throw.',
    hint: 'Jump and grab the loaf',
    hit: 'Hit by the peel!',
  },
  fuco: {
    name: 'Fuco the barnacle picker',
    line: 'Works with his flippers on. In the street too.',
    how: 'The rope of his rancaño (a scraper) snaps tight twice and rests. Jump both times or go in the long pause.',
    hint: 'Twice, then it rests',
    hit: 'Tangled in the rope!',
  },
  moncho: {
    name: 'Ladder Moncho',
    line: 'Turns round to say hello and notices nothing.',
    how: 'The ladder sweeps the whole way. If it is low, jump. If it is high, wait for it to pass.',
    hint: 'Moncho, the ladder!',
    hit: 'Moncho, please!',
  },
  pementos: {
    name: 'The peppers',
    line: 'Some are hot, some are not.',
    how: "The hot one turns red and breathes fire. Go when it dies down: you can't jump it.",
    hint: 'Wait until it dies down!',
    hit: 'That was a hot one!',
  },
  lector: {
    name: 'The price scanner',
    line: 'Everything has a price. You are on sale.',
    how: 'One low beam: jump it. Two beams: wait for them to go off.',
    hint: 'One beam, jump. Two, wait.',
    hit: 'Beep! On sale!',
  },
  farruco: {
    name: 'Farruco the piper',
    line: "He never ends a tune: the best bit's coming.",
    how: 'Press Use next to him. Asking costs you a little dance; in return, while he plays, everyone nearby dances and does no harm. The peliqueiro and the van do not stop. It works for your rivals too.',
    hint: 'Ask him to play!',
    hit: "The best bit's coming!",
  },
  quico: {
    name: 'Know-it-all Quico',
    line: 'He knows everything. If not, he says it anyway.',
    how: 'When he points with total confidence, he is wrong. When he doubts, he is right. Watch how he says it.',
    hint: 'The one who doubts is right',
    hit: 'Told you so',
  },
};

const NEIGHBOUR_TEXTS: Record<Language, Record<NeighbourId, NeighbourText>> = { gl, es, en };

export const GUISE_IDS = ['marea', 'charcos', 'pintor', 'evaristo'] as const;

type GuiseId = (typeof GUISE_IDS)[number];
type Callout = Pick<NeighbourText, 'name' | 'hint' | 'hit'>;

const GUISE_TEXTS: Record<Language, Record<GuiseId, Callout>> = {
  gl: {
    marea: { name: 'A marea', hint: 'Sobe a auga, aparta!', hit: 'Levoute a marea!' },
    charcos: { name: 'A pintura fresca', hint: 'Salta sen parar!', hit: 'Quedaches pegado na pintura!' },
    pintor: { name: 'O pintor', hint: 'Ollo á escada!', hit: 'Moncho, home, a escada!' },
    evaristo: { name: 'Don Evaristo', hint: 'Que che conta a vida!', hit: 'Contouche a vida enteira!' },
  },
  es: {
    marea: { name: 'La marea', hint: '¡Sube el agua, aparta!', hit: '¡Te llevó la marea!' },
    charcos: { name: 'La pintura fresca', hint: '¡Salta sin parar!', hit: '¡Te quedaste pegado en la pintura!' },
    pintor: { name: 'El pintor', hint: '¡Ojo con la escalera!', hit: '¡Moncho, hombre, la escalera!' },
    evaristo: { name: 'Don Evaristo', hint: '¡Que te cuenta su vida!', hit: '¡Te contó la vida entera!' },
  },
  en: {
    marea: { name: 'The tide', hint: "Water's rising, step aside!", hit: 'The tide took you!' },
    charcos: { name: 'Wet paint', hint: 'Keep hopping!', hit: 'Stuck in the paint!' },
    pintor: { name: 'The painter', hint: 'Mind the ladder!', hit: 'Moncho, the ladder!' },
    evaristo: { name: 'Don Evaristo', hint: "He'll tell you his life story!", hit: 'He told you his whole life!' },
  },
};

const AVELINO: Record<Language, string> = {
  gl: 'O señor Avelino',
  es: 'El señor Avelino',
  en: 'Mr Avelino',
};

export function neighbourText(id: string, language: Language): NeighbourText | null {
  return Object.hasOwn(NEIGHBOUR_TEXTS[language], id) ? NEIGHBOUR_TEXTS[language][id as NeighbourId] : null;
}

export function calloutOf(id: string, language: Language): Callout | null {
  return Object.hasOwn(GUISE_TEXTS[language], id) ? GUISE_TEXTS[language][id as GuiseId] : neighbourText(id, language);
}

export function neighbourName(id: string, language: Language, look = 0): string {
  if (id === 'herminia' && look === 1) return AVELINO[language];
  return neighbourText(id, language)?.name ?? '';
}
