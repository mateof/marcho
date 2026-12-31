import { fill } from './format';
import { type Language, pageLanguage } from './languages';

const gl = {
  passDog: 'Pasa, can!',
  adviceSure: 'Por aí! Seguro!',
  adviceDoubt: 'Eu… diría que por aí',
  toldYouSo: 'Díxencho eu',
  stoppageTime: 'No desconto aínda se gaña!',
  whoseChild: 'E ti, de quen ves sendo?',
  offYouGo: 'Vaite, vaite, que tes présa.',
  leftAlready: 'Eu xa marchei hai un anaco.',
  playIt: 'Que toque!',
  everybodyDance: 'Todos a bailar!',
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
  exitSign: 'Saída',
  noTouching: 'Ao peliqueiro non se lle toca.',
};

export type BubbleId = keyof typeof gl;

const es: Record<BubbleId, string> = {
  passDog: gl.passDog,
  adviceSure: '¡Por ahí! ¡Seguro!',
  adviceDoubt: 'Yo… diría que por ahí',
  toldYouSo: 'Te lo dije yo',
  stoppageTime: '¡En el descuento aún se gana!',
  whoseChild: 'Y tú, ¿de quién eres?',
  offYouGo: 'Vete, vete, que tienes prisa.',
  leftAlready: 'Yo ya me marché hace un rato.',
  playIt: '¡Que toque!',
  everybodyDance: '¡Todos a bailar!',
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
  exitSign: gl.exitSign,
  noTouching: 'Al peliqueiro no se le toca.',
};

const en: Record<BubbleId, string> = {
  passDog: gl.passDog,
  adviceSure: 'That way! Definitely!',
  adviceDoubt: "I'd… say that way",
  toldYouSo: 'Told you so',
  stoppageTime: 'You can still win in stoppage time!',
  whoseChild: 'And whose child are you?',
  offYouGo: "Off you go, you're in a hurry.",
  leftAlready: 'I left a while ago.',
  playIt: 'Play it!',
  everybodyDance: 'Everybody dance!',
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
  exitSign: gl.exitSign,
  noTouching: 'Nobody touches the peliqueiro.',
};

export const BUBBLES: Record<Language, Record<BubbleId, string>> = { gl, es, en };

export const PLACES: Record<Language, Record<'lane' | 'beach' | 'pier' | 'square', string>> = {
  gl: { lane: 'a Corredoira', beach: 'a Praia', pier: 'o Peirao', square: 'a Praza' },
  es: { lane: 'la Corredoira', beach: 'la Playa', pier: 'el Muelle', square: 'la Plaza' },
  en: { lane: 'the Lane', beach: 'the Beach', pier: 'the Pier', square: 'the Square' },
};

export function bubbleText(id: string, values: Readonly<Record<string, string>> = {}, language: Language = pageLanguage()): string {
  return Object.hasOwn(BUBBLES[language], id) ? fill(BUBBLES[language][id as BubbleId], values) : '';
}
