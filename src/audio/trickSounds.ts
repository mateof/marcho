import type { EffectId, ItemId, TrickId } from '../sim/tricks/types';
import type { SimEvent } from '../sim/types';
import type { Instrument } from './sounds';

type Own = (instrument: Instrument) => void;

const scald: Own = (instrument) => {
  instrument.hiss({ from: 3200, to: 1500, length: 0.34, volume: 0.3 });
  for (const delay of [0.05, 0.19]) instrument.tone({ from: 760, to: 1150, length: 0.09, volume: 0.2, type: 'triangle', delay });
};

const rattle =
  (times: number, volume: number): Own =>
  (instrument) => {
    for (let clack = 0; clack < times; clack++) {
      instrument.tone({ from: clack % 2 ? 1480 : 1180, to: 760, length: 0.05, volume, type: 'square', delay: clack * 0.075 });
    }
  };

const USED: Partial<Record<ItemId, Own>> = {
  paraugas: (instrument) => {
    instrument.hiss({ from: 300, to: 1500, length: 0.12, volume: 0.32 });
    instrument.tone({ from: 190, to: 330, length: 0.12, volume: 0.22, type: 'triangle' });
  },
  allo: (instrument) => {
    [310, 270, 340, 290].forEach((from, index) => instrument.tone({ from, to: from * 0.7, length: 0.06, volume: 0.18, type: 'triangle', delay: index * 0.07 }));
    for (const delay of [0.36, 0.52]) instrument.hiss({ from: 1200, to: 2600, length: 0.09, volume: 0.13, delay });
  },
  herbas: (instrument) => {
    for (const delay of [0, 0.14, 0.28]) instrument.tone({ from: 240, to: 420, length: 0.1, volume: 0.22, type: 'sine', delay });
    instrument.tone({ from: 520, to: 980, length: 0.08, volume: 0.2, type: 'square', delay: 0.56 });
  },
  pemento: (instrument) => {
    for (const delay of [0, 0.09, 0.17]) instrument.hiss({ from: 2400, to: 1100, length: 0.05, volume: 0.28, delay });
  },
  platano: (instrument) => {
    instrument.tone({ from: 700, to: 320, length: 0.16, volume: 0.17, type: 'sine' });
    instrument.hiss({ from: 700, to: 250, length: 0.08, volume: 0.24, delay: 0.15 });
  },
  orballo: (instrument) => {
    [1320, 1050, 1490, 1180, 990].forEach((from, index) => instrument.tone({ from, to: from * 0.8, length: 0.05, volume: 0.12, type: 'sine', delay: index * 0.08 }));
  },
  tinta: (instrument) => {
    instrument.hiss({ from: 260, to: 900, length: 0.4, volume: 0.34 });
    instrument.tone({ from: 120, to: 74, length: 0.36, volume: 0.24, type: 'sawtooth' });
  },
  polbo: (instrument) => {
    for (const delay of [0, 0.13]) instrument.tone({ from: 2300, to: 1500, length: 0.05, volume: 0.15, type: 'square', delay });
  },
  queimada: (instrument) => {
    for (let bubble = 0; bubble < 6; bubble++) instrument.tone({ from: 150 + bubble * 34, to: 260 + bubble * 40, length: 0.09, volume: 0.16, type: 'sine', delay: bubble * 0.09 });
    instrument.hiss({ from: 500, to: 1900, length: 0.55, volume: 0.14 });
    [147, 165, 147, 131].forEach((from, index) => instrument.tone({ from, length: 0.2, volume: 0.07, type: 'triangle', delay: 0.5 + index * 0.2 }));
  },
  vieira: rattle(5, 0.12),
};

const WARNED: Partial<Record<TrickId, Own>> = {
  chestnut: (instrument) => instrument.tone({ from: 1500, to: 480, length: 0.55, volume: 0.17, type: 'sine' }),
  loaf: (instrument) => instrument.tone({ from: 1100, to: 330, length: 0.55, volume: 0.19, type: 'sine' }),
  orballo: (instrument) => {
    instrument.hiss({ from: 190, to: 90, length: 0.6, volume: 0.36 });
    instrument.tone({ from: 98, to: 62, length: 0.5, volume: 0.26, type: 'triangle' });
  },
  tinta: (instrument) => {
    instrument.hiss({ from: 300, to: 1400, length: 0.65, volume: 0.22 });
    instrument.tone({ from: 180, to: 420, length: 0.65, volume: 0.15, type: 'sawtooth' });
  },
  polbo: (instrument) => {
    for (const delay of [0, 0.12, 0.24]) instrument.tone({ from: 330 + delay * 900, to: 260 + delay * 900, length: 0.09, volume: 0.23, type: 'triangle', delay });
  },
  slap: (instrument) => {
    instrument.tone({ from: 620, to: 1500, length: 0.18, volume: 0.17, type: 'sine' });
    instrument.hiss({ from: 700, to: 2600, length: 0.14, volume: 0.16 });
  },
  vieira: rattle(9, 0.17),
};

const LANDED: Partial<Record<TrickId, Own>> = {
  chestnut: scald,
  loaf: scald,
  fire: scald,
  platano: (instrument) => {
    instrument.tone({ from: 420, to: 1700, length: 0.28, volume: 0.22, type: 'sine' });
    instrument.tone({ from: 170, to: 65, length: 0.18, volume: 0.34, type: 'sine', delay: 0.3 });
  },
  orballo: (instrument) => {
    instrument.hiss({ from: 2600, to: 1700, length: 0.5, volume: 0.2 });
    [1240, 990, 1400].forEach((from, index) => instrument.tone({ from, to: from * 0.8, length: 0.05, volume: 0.13, type: 'sine', delay: index * 0.13 }));
  },
  tinta: (instrument) => {
    instrument.hiss({ from: 900, to: 180, length: 0.26, volume: 0.42 });
    instrument.tone({ from: 230, to: 70, length: 0.24, volume: 0.3, type: 'sine' });
  },
  polbo: (instrument) => {
    instrument.tone({ from: 520, to: 140, length: 0.12, volume: 0.32, type: 'sine' });
    instrument.hiss({ from: 500, to: 1600, length: 0.07, volume: 0.2, delay: 0.1 });
  },
  slap: (instrument) => {
    instrument.hiss({ from: 2600, to: 900, length: 0.07, volume: 0.42 });
    instrument.tone({ from: 320, to: 170, length: 0.09, volume: 0.3, type: 'triangle' });
    [2100, 2700, 2350].forEach((from, index) => instrument.tone({ from, length: 0.07, volume: 0.07, type: 'square', delay: 0.03 + index * 0.045 }));
  },
  vieira: (instrument) => {
    rattle(2, 0.2)(instrument);
    instrument.tone({ from: 260, to: 80, length: 0.22, volume: 0.36, type: 'sine', delay: 0.08 });
  },
};

const LET_GO: Partial<Record<EffectId, Own>> = {
  flame: (instrument) => instrument.hiss({ from: 1600, to: 300, length: 0.3, volume: 0.16 }),
  gripped: (instrument) => instrument.tone({ from: 260, to: 900, length: 0.08, volume: 0.28, type: 'sine' }),
  inked: (instrument) => instrument.hiss({ from: 1400, to: 2600, length: 0.18, volume: 0.13 }),
};

function playFire(instrument: Instrument): void {
  instrument.tone({ from: 700, to: 2100, length: 0.48, volume: 0.17, type: 'sine' });
  instrument.hiss({ from: 380, to: 1500, length: 0.9, volume: 0.36, delay: 0.5 });
}

function playFlip(instrument: Instrument): void {
  instrument.hiss({ from: 500, to: 2300, length: 0.34, volume: 0.34 });
  [330, 440, 294].forEach((from, index) => instrument.tone({ from, length: 0.08, volume: 0.17, type: 'triangle', delay: 0.1 + index * 0.08 }));
}

function playMiss(instrument: Instrument): void {
  instrument.hiss({ from: 1500, to: 400, length: 0.2, volume: 0.18 });
}

function playBasket(instrument: Instrument): void {
  instrument.hiss({ from: 900, to: 1700, length: 0.08, volume: 0.16 });
  [659, 880, 1109].forEach((from, index) => instrument.tone({ from, length: 0.16, volume: 0.17, delay: 0.05 + index * 0.06 }));
}

export function playTrick(event: SimEvent, instrument: Instrument): void {
  switch (event.type) {
    case 'basket':
      playBasket(instrument);
      break;
    case 'itemUsed':
      USED[event.item]?.(instrument);
      break;
    case 'itemWaits':
      instrument.tone({ from: 220, to: 196, length: 0.12, volume: 0.16 });
      break;
    case 'trickWarns':
      WARNED[event.trick]?.(instrument);
      break;
    case 'trick':
      LANDED[event.trick]?.(instrument);
      break;
    case 'trickMisses':
      if (event.trick === 'slap') playMiss(instrument);
      break;
    case 'effectEnds':
      LET_GO[event.effect]?.(instrument);
      break;
    case 'pepperBurns':
      playFire(instrument);
      break;
    case 'umbrellaFlips':
      playFlip(instrument);
      break;
    case 'cloudPasses':
      LANDED.orballo?.(instrument);
  }
}
