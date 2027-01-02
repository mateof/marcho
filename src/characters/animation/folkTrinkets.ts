import { type DogId, DOG_MOUTHS } from '../beasts/dogs';
import { SIDES } from '../limbs';
import { smooth, TAU } from '../math';
import type { Point } from '../rig';
import { BARKS, BEAST_WARNS, XABARIL_UNRAVELS } from './beastClips';
import { NECORA_WARNS } from './creatureClips';
import { PARROT_SQUAWKS } from './evaristoClips';
import { cloud, type Trinket, tune } from './trinkets';
import { CHELO_CALLS, CHELO_SHOUTS, FARRUCO_PLAYS, FUCO_CREAKS, REMEDIOS_STEAMS } from './villagerClips';

type Show = (seconds: number) => Trinket[];

const bursts = (times: readonly number[], from: Point, size: number, count: number, lasts: number): Show => (seconds) => times.flatMap((start) => cloud(seconds, start, from, size, count, lasts));

const shouts = (from: Point, reach: number, every: number): Show => (seconds) =>
  [0, 0.2].map((delay) => {
    const share = Math.max(0, (seconds % every) / every - delay) / (1 - delay);
    return { kind: 'shout', at: from, turn: [0.25, 0, 0], size: share < 0.78 ? reach * (0.35 + share * 0.9) * smooth(0, 0.12, share) * smooth(0.78, 0.66, share) : 0 };
  });

const loosened: Show = (seconds) =>
  Array.from({ length: 7 }, (_, index) => {
    const life = Math.max(0, seconds - 0.35 - index * 0.05);
    const turn = index * 2.4;
    const reach = 0.25 + life * 0.75;
    const height = Math.max(0.1, 0.5 + life * 2.2 - life * life * 4.6);
    return { kind: 'skein', at: [Math.sin(turn) * reach, height, Math.cos(turn) * reach], turn: [life * 9, turn, 0], size: smooth(0, 0.12, life) * (1.1 + (index % 3) * 0.3) };
  });

const marching: Show = (seconds) =>
  [0, 1, 2].map((index) => {
    const share = (seconds / (FARRUCO_PLAYS / 2) + index / 3) % 1;
    const side = index % 2 ? 1 : -1;
    return { kind: 'note', at: [side * (0.45 + share * 0.3), 1.0 + share * 0.95, 0.35 + Math.sin(share * TAU) * 0.08], turn: [0, 0, Math.sin(share * TAU * 2) * 0.3], size: smooth(0, 0.15, share) * smooth(1, 0.75, share) * 1.25 };
  });

const barking = (id: DogId): Record<string, Show> => ({ warning: shouts(DOG_MOUTHS[id], DOG_MOUTHS[id][1] * 0.75, BEAST_WARNS / BARKS) });

const FOLK: Record<string, Record<string, Show>> = {
  cans: barking('trasno'),
  faisca: barking('faisca'),
  roque: barking('roque'),
  chelo: { warning: shouts([0, 1.95, 0.2], 1.15, CHELO_CALLS / CHELO_SHOUTS) },
  polbo: { warning: (seconds) => SIDES.flatMap((side) => bursts([0, 0.2], [side * 0.62, 0.62, 0.3], 0.12, 4, 0.5)(seconds)) },
  farol: { warning: shouts([0, 1.72, 0.25], 0.75, 0.35) },
  saba: { warning: shouts([0, 2.5, 0.1], 0.8, 0.25) },
  necoras: { warning: shouts([0, 0.3, 0.05], 0.62, NECORA_WARNS / 2) },
  farruco: { warning: (seconds) => tune(seconds, 0.05, 0.1, [0, 1.3, 0.3]), play: marching },
  remedios: { warning: bursts([0, 0.12, 0.24].map((start) => start - REMEDIOS_STEAMS * 0.2), [0, 0.42, 0.5], 0.17, 5, 0.8) },
  fuco: { warning: bursts([0.05, 0.4].map((start) => start * FUCO_CREAKS), [0.42, 2.46, 0], 0.09, 4, 0.7) },
  xabaril: { warning: bursts([0, BEAST_WARNS / 2], [0, 0.5, 1.3], 0.13, 5, BEAST_WARNS / 2), unravel: (seconds) => loosened(Math.min(seconds, XABARIL_UNRAVELS)) },
  sebesaurio: { warning: bursts([0, BEAST_WARNS / 2], [0, 0.8, 0.1], 0.13, 6, BEAST_WARNS / 2) },
  guia: { warning: shouts([0, 1.5, 0.2], 0.95, 0.5) },
  tuna: { warning: (seconds) => tune(seconds, 0.05, 0.1, [0, 1.3, 0.3]), run: marching, bite: marching, proud: marching },
  evaristo: { warning: shouts([0, 1.95, 0.1], 0.95, BEAST_WARNS / PARROT_SQUAWKS) },
  arqueologa: { warning: shouts([0, 1.3, 0.35], 0.7, 0.35) },
  ferreiro: { burp: bursts([0.1, 0.25], [0, 0.7, 0.52], 0.15, 6, 0.7) },
  guerreiro: { warning: bursts([0, BEAST_WARNS / 2], [0, 0.95, 0.1], 0.13, 6, BEAST_WARNS / 2) },
  muino: { warning: bursts([0.1, 0.5], [0, 0.55, 0], 0.08, 4, 0.5) },
  pementos: { burp: bursts([0.12, 0.25], [0, 0.85, 0.02], 0.16, 6, 0.7) },
};

export const folkTrinketsAt = (role: string, clip: string, seconds: number): Trinket[] => FOLK[role]?.[clip]?.(seconds) ?? [];
