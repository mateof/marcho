import type { SimEvent } from '../sim/types';
import type { Instrument } from './sounds';

type Own = (instrument: Instrument) => void;

const chime =
  (notes: readonly number[], gap = 0.08, volume = 0.2, length = 0.24): Own =>
  (instrument) =>
    notes.forEach((from, index) => instrument.tone({ from, length, volume, delay: index * gap }));

const JIG = [494, 587, 659, 740, 659, 587, 659, 494, 440, 494, 587, 494, 440, 494, 587, 659, 740, 880, 740, 659, 587, 494, 440, 392];
const JIG_BEAT = 3;
export const JIG_STEPS_A_SECOND = 6;

export function playPipes(instrument: Instrument, step: number): void {
  const isStrong = step % JIG_BEAT === 0;
  if (isStrong) for (const from of [98, 196]) instrument.tone({ from, length: (JIG_BEAT / JIG_STEPS_A_SECOND) * 1.5, volume: 0.06, type: 'sawtooth' });
  instrument.tone({ from: JIG[step % JIG.length], length: isStrong ? 0.19 : 0.14, volume: isStrong ? 0.13 : 0.09, type: 'sawtooth' });
}

const LAUGH = [[980, 620], [1080, 660], [1020, 600], [880, 520]] as const;

export function playGullLaugh(instrument: Instrument, pan: number, delay = 0): void {
  LAUGH.forEach(([from, to], index) => instrument.tone({ from, to, length: 0.13, volume: 0.17, type: 'sawtooth', delay: delay + index * 0.15, pan }));
}

export function playGullWhistle(instrument: Instrument, seconds: number, until: AbortSignal): void {
  instrument.tone({ from: 1900, to: 480, length: seconds, volume: 0.15, type: 'sine', until });
}

const OWN_SOUNDS: Partial<Record<SimEvent['type'], Own>> = {
  jump: (instrument) => {
    instrument.tone({ from: 260, to: 620, length: 0.16, volume: 0.2 });
  },
  land: (instrument) => {
    instrument.tone({ from: 150, to: 70, length: 0.1, volume: 0.28, type: 'sine' });
    instrument.hiss({ from: 900, to: 350, length: 0.08, volume: 0.12 });
  },
  fall: (instrument) => {
    instrument.tone({ from: 760, to: 240, length: 0.28, volume: 0.18, type: 'triangle' });
    instrument.tone({ from: 130, to: 52, length: 0.16, volume: 0.42, type: 'sine', delay: 0.29 });
    instrument.hiss({ from: 700, to: 240, length: 0.18, volume: 0.22, delay: 0.29 });
  },
  splash: (instrument) => {
    instrument.tone({ from: 300, to: 90, length: 0.14, volume: 0.3, type: 'sine' });
    instrument.hiss({ from: 2600, to: 500, length: 0.34, volume: 0.32 });
    [620, 880, 740].forEach((from, index) => instrument.tone({ from, to: from * 1.4, length: 0.06, volume: 0.1, delay: 0.24 + index * 0.09, type: 'sine' }));
  },
  stun: (instrument) => {
    instrument.tone({ from: 190, to: 60, length: 0.22, volume: 0.45, type: 'square' });
    [880, 740, 930].forEach((from, index) => instrument.tone({ from, to: from * 0.85, length: 0.2, volume: 0.1, delay: 0.2 + index * 0.16, type: 'sine' }));
  },
  caught: (instrument) => instrument.tone({ from: 420, to: 180, length: 0.24, volume: 0.26 }),
  released: chime([330, 494]),
  shove: (instrument) => {
    instrument.tone({ from: 170, to: 65, length: 0.2, volume: 0.4, type: 'square' });
    instrument.hiss({ from: 1400, to: 300, length: 0.18, volume: 0.25 });
  },
  reel: (instrument) => {
    for (let turn = 0; turn < 7; turn++) instrument.tone({ from: 300 + turn * 62, to: 260 + turn * 62, length: 0.08, volume: 0.16, type: 'square', delay: turn * 0.075 });
  },
  reelEnd: chime([392, 330], 0.07, 0.16, 0.14),
  pickup: chime([523, 659, 784], 0.06),
  loaf: chime([440, 554, 659, 880], 0.06),
  gesture: chime([494, 440], 0.09, 0.14),
  greet: chime([587, 784], 0.12, 0.2, 0.2),
  chaserDefeated: chime([392, 523, 659, 784], 0.09, 0.22, 0.32),
  splat: (instrument) => {
    instrument.tone({ from: 230, to: 70, length: 0.16, volume: 0.42, type: 'sine' });
    instrument.hiss({ from: 1100, to: 260, length: 0.2, volume: 0.3 });
    playGullLaugh(instrument, 0, 0.22);
  },
  gullMisses: (instrument) => {
    instrument.tone({ from: 180, to: 70, length: 0.12, volume: 0.22, type: 'sine' });
    instrument.tone({ from: 720, to: 360, length: 0.34, volume: 0.14, type: 'sawtooth', delay: 0.16 });
  },
  cleaned: (instrument) => [0, 0.14].forEach((delay) => instrument.hiss({ from: 700, to: 2400, length: 0.09, volume: 0.16, delay })),
  turbo: (instrument) => {
    instrument.hiss({ from: 900, to: 5200, length: 0.32, volume: 0.24 });
    [392, 523, 698, 932].forEach((from, index) => instrument.tone({ from, to: from * 1.12, length: 0.1, volume: 0.17, delay: index * 0.05 }));
  },
  slideStarts: (instrument) => {
    instrument.tone({ from: 330, to: 880, length: 0.18, volume: 0.18, type: 'triangle' });
    instrument.hiss({ from: 500, to: 2600, length: 0.75, volume: 0.2, delay: 0.16 });
  },
  slideBumps: (instrument) => {
    instrument.tone({ from: 300, to: 120, length: 0.12, volume: 0.3, type: 'square' });
    instrument.tone({ from: 160, to: 260, length: 0.12, volume: 0.18, type: 'sine', delay: 0.1 });
  },
  slideEnds: (instrument) => {
    instrument.hiss({ from: 2400, to: 400, length: 0.26, volume: 0.24 });
    instrument.tone({ from: 140, to: 70, length: 0.12, volume: 0.26, type: 'sine' });
  },
  lookout: chime([440, 587, 740, 880], 0.12, 0.16, 0.5),
  bite: (instrument) => {
    instrument.tone({ from: 240, to: 110, length: 0.2, volume: 0.36, type: 'sawtooth' });
    instrument.hiss({ from: 2200, to: 600, length: 0.12, volume: 0.3 });
  },
  shout: (instrument) => {
    instrument.tone({ from: 330, to: 520, length: 0.13, volume: 0.3, type: 'sawtooth' });
    instrument.tone({ from: 500, to: 340, length: 0.16, volume: 0.24, type: 'sawtooth', delay: 0.13 });
  },
  letGo: chime([392, 587], 0.1),
  dogSits: chime([330, 392, 523], 0.09),
  truceEnds: chime([587, 392], 0.12, 0.14),
  advice: chime([262, 330], 0.16, 0.18, 0.2),
  finish: chime([523, 659, 784, 1047, 784, 1047], 0.11, 0.26, 0.4),
};

export function playOwn(type: SimEvent['type'], instrument: Instrument): void {
  OWN_SOUNDS[type]?.(instrument);
}

export function playRivalFinish(instrument: Instrument): void {
  chime([784, 659, 784, 659], 0.16, 0.16, 0.4)(instrument);
}

export function playBell(instrument: Instrument): void {
  for (const from of [880, 1318, 2217]) instrument.tone({ from, length: 0.9, volume: 0.09, type: 'sine' });
}

export function playCount(instrument: Instrument, isGo: boolean): void {
  instrument.tone({ from: isGo ? 784 : 392, length: isGo ? 0.6 : 0.2, volume: 0.26, type: 'triangle' });
  if (isGo) instrument.tone({ from: 1175, length: 0.6, volume: 0.12, type: 'triangle' });
}

export function playPress(instrument: Instrument): void {
  instrument.tone({ from: 420, to: 640, length: 0.06, volume: 0.12 });
}
