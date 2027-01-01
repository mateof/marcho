import type { Instrument } from './sounds';

type Play = (instrument: Instrument, volume: number, pan: number) => void;

const knocks =
  (notes: readonly number[], gap: number, length: number, type: OscillatorType = 'square'): Play =>
  (instrument, volume, pan) =>
    notes.forEach((from, index) => instrument.tone({ from, to: from * 0.7, length, volume: volume * 0.3, type, delay: index * gap, pan }));

const sweep =
  (from: number, to: number, length: number, q = 1.2): Play =>
  (instrument, volume, pan) =>
    instrument.hiss({ from, to, length, volume: volume * 0.45, q, pan });

const voice =
  (notes: readonly (readonly [from: number, to: number])[], gap: number, length: number, type: OscillatorType = 'sawtooth'): Play =>
  (instrument, volume, pan) =>
    notes.forEach(([from, to], index) => instrument.tone({ from, to, length, volume: volume * 0.24, type, delay: index * gap, pan }));

const together =
  (...plays: Play[]): Play =>
  (instrument, volume, pan) =>
    plays.forEach((play) => play(instrument, volume, pan));

export const KIND_WARNINGS: Readonly<Record<string, Play>> = {
  spikes: knocks([900, 1050, 980], 0.07, 0.05),
  barrier: knocks([190, 170, 190], 0.11, 0.09),
  fire: together(sweep(700, 2600, 0.5), knocks([1500, 1900], 0.13, 0.03)),
  laser: voice([[420, 440], [420, 460]], 0.2, 0.18, 'square'),
  arm: sweep(240, 620, 0.45, 3),
  centola: knocks([1300, 1100, 1350, 1150], 0.06, 0.04),
  polbo: together(voice([[180, 420]], 0, 0.3, 'sine'), sweep(500, 1400, 0.3, 4)),
  necoras: knocks([1700, 1850, 1650, 1900, 1750, 1950], 0.045, 0.03),
  charcos: voice([[300, 620], [360, 760], [320, 700]], 0.11, 0.08, 'sine'),
  marea: together(sweep(300, 1100, 0.5, 0.8), knocks([620, 540], 0.16, 0.08, 'triangle')),
  vento: together(sweep(260, 1900, 0.8, 2.4), sweep(700, 2600, 0.5, 5), knocks([2900, 2500, 3100, 2700], 0.1, 0.02, 'triangle')),
  farol: together(knocks([820, 1240], 0.12, 0.05, 'triangle'), voice([[520, 880]], 0.1, 0.32, 'sine')),
  saba: together(voice([[880, 640], [760, 1020], [900, 620]], 0.13, 0.11, 'triangle'), sweep(1600, 500, 0.45, 1.6)),
  nasas: together(knocks([520, 410, 560, 430], 0.07, 0.04), voice([[240, 520]], 0.1, 0.2, 'triangle')),
  bola: together(knocks([2100, 2500, 2100, 2700, 2300, 2800], 0.09, 0.07, 'triangle'), sweep(160, 420, 0.8, 0.8)),
  gargola: together(voice([[140, 260], [170, 320], [130, 280]], 0.14, 0.12, 'sine'), sweep(300, 900, 0.5, 3)),
  paraugas: together(knocks([1100, 1250, 1050, 1300, 1150], 0.06, 0.03, 'triangle'), sweep(1600, 3400, 0.2, 2)),
  guia: together(voice([[880, 1180], [990, 1320]], 0.16, 0.12, 'triangle'), knocks([300, 260, 310, 270], 0.1, 0.05)),
  luces: voice([[110, 118], [220, 236]], 0.05, 0.6, 'square'),
  berberechos: knocks([2100, 1500], 0.09, 0.05, 'triangle'),
  percebes: together(voice([[320, 210]], 0, 0.22, 'sine'), sweep(900, 400, 0.25)),
  navallas: voice([[260, 1500]], 0, 0.16, 'triangle'),
  onda: sweep(260, 1500, 0.9, 0.7),
  balbina: together(knocks([240, 210], 0.14, 0.09), sweep(1500, 3200, 0.5)),
  remedios: together(sweep(2600, 900, 0.4), knocks([330], 0, 0.12, 'triangle')),
  fuco: voice([[330, 460], [440, 390]], 0.17, 0.15),
  moncho: knocks([140, 120, 150, 125], 0.1, 0.09, 'sine'),
  pintor: together(knocks([140, 120, 150, 125], 0.1, 0.09, 'sine'), knocks([980, 820], 0.14, 0.06, 'triangle')),
  pementos: together(sweep(1200, 4200, 0.5, 2), knocks([2400, 2700, 2500], 0.08, 0.02)),
  muino: knocks([110, 95, 120, 100, 125], 0.16, 0.12, 'triangle'),
  ferreiro: together(sweep(300, 1600, 0.6, 1.2), knocks([1400, 1380], 0.2, 0.08, 'triangle')),
  arqueologa: voice([[620, 780], [760, 540]], 0.13, 0.14, 'triangle'),
  lector: voice([[1320, 1320], [1760, 1760]], 0.13, 0.09, 'sine'),
  herminia: voice([[430, 560], [520, 480], [560, 640], [480, 420]], 0.12, 0.11),
  peliqueiro: knocks([720, 910, 760, 960, 700], 0.075, 0.12, 'triangle'),
  chelo: voice([[250, 330], [300, 240], [280, 370]], 0.13, 0.12),
  farruco: voice([[392, 392], [440, 440], [523, 523]], 0.14, 0.16),
  quico: voice([[210, 260], [260, 340]], 0.18, 0.17),
};

export const CHASER_CALLS: Readonly<Record<string, Play>> = {
  xabaril: together(voice([[120, 80], [150, 85]], 0.2, 0.18), sweep(420, 180, 0.4, 2)),
  evaristo: together(voice([[1500, 1900], [1700, 1100]], 0.16, 0.12), voice([[230, 260], [250, 200]], 0.2, 0.16)),
  guerreiro: sweep(600, 140, 0.5, 1.6),
  sebesaurio: together(voice([[260, 140], [330, 150]], 0.18, 0.26), sweep(2400, 900, 0.5, 0.8), knocks([180, 160, 180], 0.1, 0.05)),
  tuna: together(voice([[587, 587], [587, 587], [659, 659], [740, 740], [659, 659], [554, 554], [587, 587]], 0.13, 0.15, 'triangle'), voice([[294, 294], [440, 440], [370, 370], [440, 440], [277, 277], [440, 440], [294, 294]], 0.13, 0.12, 'triangle')),
  cans: voice([[420, 260], [450, 270], [520, 280]], 0.17, 0.11),
};

export function warn(kind: string, instrument: Instrument, volume: number, pan: number): void {
  if (Object.hasOwn(KIND_WARNINGS, kind)) KIND_WARNINGS[kind](instrument, volume, pan);
}

export function call(chaser: string, instrument: Instrument, volume: number, pan = 0): void {
  (Object.hasOwn(CHASER_CALLS, chaser) ? CHASER_CALLS[chaser] : CHASER_CALLS.xabaril)(instrument, volume, pan);
}
