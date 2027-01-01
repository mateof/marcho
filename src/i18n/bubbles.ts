import { fill } from './format';
import { type Language, pageLanguage } from './languages';

const gl = {
  you: 'Ti',
  passDog: 'Pasa, can!',
  anotherDay: 'Outro día!',
  adviceSure: 'Por aí! Seguro!',
  adviceDoubt: 'Eu… diría que por aí',
  stoppageTime: 'No desconto aínda se gaña!',
  whoseChild: 'E ti, de quen ves sendo?',
  offYouGo: 'Vaite, vaite, que tes présa.',
  leftAlready: 'Eu xa marchei hai un anaco.',
  playIt: 'Que toque!',
  bestToCome: 'Falta o mellor!',
  hotPeel: 'Vai quente!',
  tooThin: 'Estás fraco!',
  ropeTight: 'Vai!',
  vanTo: 'Vou para {place}!',
  freshFish: 'Peixe fresco, veciñas!',
  nearlyOut: 'Hai un case fóra! E sen mercar nada!',
  colleague: 'Colega!',
  ladder: 'Moncho!',
  hey: 'Eh!',
  scared: 'Ui!',
  onSale: 'Oferta',
  frozen: 'Conxelado',
  price: '2,95 €',
  noTouching: 'Ao peliqueiro non se lle toca.',
  havana: 'Cando eu estaba na Habana…',
  luckySon: 'Iso dá sorte, filliño!',
  luckyDaughter: 'Iso dá sorte, filliña!',
  betterAim: 'No meu tempo apuntaban peor.',
  notMyFish: 'Iso non cho vendín eu!',
  notSugar: 'Iso non é azucre, non.',
  isPaint: 'É pintura! Seguro!',
  offKey: 'Tamén ela desafina!',
};

export type BubbleId = keyof typeof gl;

const es: Record<BubbleId, string> = {
  you: 'Tú',
  passDog: gl.passDog,
  anotherDay: gl.anotherDay,
  adviceSure: '¡Por ahí! ¡Seguro!',
  adviceDoubt: 'Yo… diría que por ahí',
  stoppageTime: '¡En el descuento aún se gana!',
  whoseChild: 'Y tú, ¿de quién eres?',
  offYouGo: 'Vete, vete, que tienes prisa.',
  leftAlready: 'Yo ya me marché hace un rato.',
  playIt: '¡Que toque!',
  bestToCome: '¡Falta lo mejor!',
  hotPeel: '¡Va caliente!',
  tooThin: '¡Estás flaco!',
  ropeTight: '¡Va!',
  vanTo: '¡Voy para {place}!',
  freshFish: '¡Pescado fresco, vecinas!',
  nearlyOut: '¡Hay uno casi fuera! ¡Y sin comprar nada!',
  colleague: '¡Colega!',
  ladder: '¡Moncho!',
  hey: '¡Eh!',
  scared: '¡Uy!',
  onSale: 'Oferta',
  frozen: 'Congelado',
  price: gl.price,
  noTouching: 'Al peliqueiro no se le toca.',
  havana: 'Cuando yo estaba en La Habana…',
  luckySon: '¡Eso da suerte, hijo!',
  luckyDaughter: '¡Eso da suerte, hija!',
  betterAim: 'En mis tiempos apuntaban peor.',
  notMyFish: '¡Eso no te lo he vendido yo!',
  notSugar: 'Eso no es azúcar, no.',
  isPaint: '¡Es pintura! ¡Seguro!',
  offKey: '¡Ella también desafina!',
};

const en: Record<BubbleId, string> = {
  you: 'You',
  passDog: gl.passDog,
  anotherDay: gl.anotherDay,
  adviceSure: 'That way! Definitely!',
  adviceDoubt: "I'd… say that way",
  stoppageTime: 'You can still win in stoppage time!',
  whoseChild: 'And whose child are you?',
  offYouGo: "Off you go, you're in a hurry.",
  leftAlready: 'I left a while ago.',
  playIt: 'Play it!',
  bestToCome: "The best bit's coming!",
  hotPeel: 'Hot stuff coming!',
  tooThin: 'You need feeding!',
  ropeTight: 'Heads up!',
  vanTo: 'Heading to {place}!',
  freshFish: 'Fresh fish, neighbours!',
  nearlyOut: "Someone's nearly out! And bought nothing!",
  colleague: 'Colleague!',
  ladder: 'Moncho!',
  hey: 'Hey!',
  scared: 'Oh!',
  onSale: 'On sale',
  frozen: 'Frozen',
  price: gl.price,
  noTouching: 'Nobody touches the peliqueiro.',
  havana: 'Back when I was in Havana…',
  luckySon: "That's good luck, my dear!",
  luckyDaughter: "That's good luck, my dear!",
  betterAim: 'Their aim was worse in my day.',
  notMyFish: "You didn't buy that from me!",
  notSugar: "That's not icing sugar.",
  isPaint: "It's paint! Definitely!",
  offKey: "She's off-key too!",
};

export type Place = 'corredoira' | 'praia' | 'peirao' | 'praza' | 'cores' | 'beiramar' | 'hortas' | 'marina' | 'cidadevella' | 'torre' | 'paseo' | 'carreixos' | 'cabo' | 'areal' | 'croa' | 'muralla' | 'cabanas' | 'con' | 'berbes' | 'ensanche' | 'porto' | 'monte' | 'soportais' | 'prazagrande' | 'mercado' | 'alameda';

export const BUBBLES: Record<Language, Record<BubbleId, string>> = { gl, es, en };

export const PLACES: Record<Language, Record<Place, string>> = {
  gl: { corredoira: 'a Corredoira', praia: 'a Praia', peirao: 'o Peirao', praza: 'a Praza', cores: 'as Cores', beiramar: 'a Beiramar', hortas: 'as Hortas', marina: 'a Mariña', cidadevella: 'a Cidade Vella', torre: 'a Torre', paseo: 'o Paseo', carreixos: 'os Carreixos', cabo: 'o Cabo', areal: 'o Areal', croa: 'a Croa', muralla: 'a Muralla', cabanas: 'as Cabanas', con: 'o Con', berbes: 'o Berbés', ensanche: 'o Ensanche', porto: 'o Porto', monte: 'o Monte', soportais: 'os Soportais', prazagrande: 'a Praza Grande', mercado: 'o Mercado', alameda: 'a Alameda' },
  es: { corredoira: 'la Corredoira', praia: 'la Playa', peirao: 'el Muelle', praza: 'la Plaza', cores: 'los Colores', beiramar: 'la Orilla', hortas: 'las Huertas', marina: 'la Marina', cidadevella: 'la Ciudad Vieja', torre: 'la Torre', paseo: 'el Paseo', carreixos: 'los Callejones', cabo: 'el Cabo', areal: 'el Arenal', croa: 'la Croa', muralla: 'la Muralla', cabanas: 'las Cabañas', con: 'el Peñasco', berbes: 'el Berbés', ensanche: 'el Ensanche', porto: 'el Puerto', monte: 'el Monte', soportais: 'los Soportales', prazagrande: 'la Plaza Grande', mercado: 'el Mercado', alameda: 'la Alameda' },
  en: { corredoira: 'the Lane', praia: 'the Beach', peirao: 'the Pier', praza: 'the Square', cores: 'the Colours', beiramar: 'the Waterside', hortas: 'the Gardens', marina: 'the Marina', cidadevella: 'the Old Town', torre: 'the Tower', paseo: 'the Promenade', carreixos: 'the Alleys', cabo: 'the Cape', areal: 'the Sands', croa: 'the Crown', muralla: 'the Wall', cabanas: 'the Huts', con: 'the Crag', berbes: 'the Berbés', ensanche: 'the New Town', porto: 'the Port', monte: 'the Hill', soportais: 'the Arcades', prazagrande: 'the Great Square', mercado: 'the Market', alameda: 'the Park' },
};

export function speechOf(id: BubbleId, place: Place | undefined, language: Language): string {
  return bubbleText(id, place ? { place: PLACES[language][place] } : {}, language);
}

export function bubbleText(id: string, values: Readonly<Record<string, string>> = {}, language: Language = pageLanguage()): string {
  return Object.hasOwn(BUBBLES[language], id) ? fill(BUBBLES[language][id as BubbleId], values) : '';
}
