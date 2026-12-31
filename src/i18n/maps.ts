import type { MapId } from '../sim/types';
import type { MapChoice } from '../storage/profile';
import type { Language } from './languages';

const NAMES: Record<MapId, { name: string; nickname: string }> = {
  porto: { name: 'Porto Marchar', nickname: '' },
  coruna: { name: 'A Coruña', nickname: 'Agárrate á farola' },
  vigo: { name: 'Vigo', nickname: 'Costa arriba' },
  castros: { name: 'Castros', nickname: 'Sen recunchos' },
  corme: { name: 'Corme', nickname: 'Se cabes de lado, é rúa' },
  redes: { name: 'Redes', nickname: 'Redes sen cobertura' },
  santiago: { name: 'Santiago', nickname: 'Que chove, Santiago' },
};

const LINES: Record<Language, Record<MapId, string>> = {
  gl: {
    porto: 'A vila onde ninguén quere que marches.',
    coruna: 'Moito cristal e un vento que te peitea gratis.',
    vigo: 'Aquí todo é costa arriba, ata a baixada.',
    castros: 'Dous mil anos aquí e ninguén atopou a saída.',
    corme: 'Se te cruzas con alguén, xa sodes familia.',
    redes: 'As únicas redes nas que paga a pena quedar enganchado.',
    santiago: 'Todos chegan andando. Ti vas marchar correndo.',
  },
  es: {
    porto: 'La villa donde nadie quiere que te marches.',
    coruna: 'Mucho cristal y un viento que te peina gratis.',
    vigo: 'Aquí todo es cuesta arriba, hasta la bajada.',
    castros: 'Dos mil años aquí y nadie encontró la salida.',
    corme: 'Si te cruzas con alguien, ya sois familia.',
    redes: 'Las únicas redes en las que merece la pena quedarse enganchado.',
    santiago: 'Todos llegan andando. Tú te vas a ir corriendo.',
  },
  en: {
    porto: 'The town where nobody wants you to leave.',
    coruna: 'Lots of glass, and a wind that does your hair for free.',
    vigo: "It's uphill all the way, even going down.",
    castros: 'Two thousand years here and nobody found the way out.',
    corme: "Pass someone here and you're practically family.",
    redes: 'The only network worth getting hooked on.',
    santiago: "Everyone walks here. You'll be leaving at a run.",
  },
};

const RANDOM: Record<Language, { name: string; line: string }> = {
  gl: { name: 'Ao chou', line: 'A sorte decide onde che toca.' },
  es: { name: 'Al azar', line: 'La suerte decide dónde te toca.' },
  en: { name: 'Surprise me', line: 'Luck decides where you end up.' },
};

export interface MapText {
  name: string;
  nickname: string;
  line: string;
}

export function mapText(map: MapChoice, language: Language): MapText {
  if (map === 'random') return { ...RANDOM[language], nickname: '' };
  return { ...NAMES[map], line: LINES[language][map] };
}
