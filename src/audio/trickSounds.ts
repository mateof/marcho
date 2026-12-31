import type { ItemId, TrickId } from '../sim/tricks/types';
import type { SimEvent } from '../sim/types';
import type { Instrument } from './sounds';

type Own = (instrument: Instrument) => void;

const rattle =
  (times: number, volume: number): Own =>
  (instrument) => {
    for (let clack = 0; clack < times; clack++) {
      instrument.tone({ from: clack % 2 ? 1480 : 1180, to: 760, length: 0.05, volume, type: 'square', delay: clack * 0.075 });
    }
  };

const USED: Partial<Record<ItemId, Own>> = {
  queimada: (instrument) => {
    for (let bubble = 0; bubble < 6; bubble++) instrument.tone({ from: 150 + bubble * 34, to: 260 + bubble * 40, length: 0.09, volume: 0.16, type: 'sine', delay: bubble * 0.09 });
    instrument.hiss({ from: 500, to: 1900, length: 0.55, volume: 0.14 });
    [147, 165, 147, 131].forEach((from, index) => instrument.tone({ from, length: 0.2, volume: 0.07, type: 'triangle', delay: 0.5 + index * 0.2 }));
  },
  vieira: rattle(5, 0.12),
};

const WARNED: Partial<Record<TrickId, Own>> = {
  slap: (instrument) => {
    instrument.tone({ from: 620, to: 1500, length: 0.18, volume: 0.17, type: 'sine' });
    instrument.hiss({ from: 700, to: 2600, length: 0.14, volume: 0.16 });
  },
  vieira: rattle(9, 0.17),
};

const LANDED: Partial<Record<TrickId, Own>> = {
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
      if (event.effect === 'flame') instrument.hiss({ from: 1600, to: 300, length: 0.3, volume: 0.16 });
  }
}
