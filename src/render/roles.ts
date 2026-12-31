import { mechanicOf, MECHANICS } from '../sim/hazards';
import type { Hazard } from '../sim/types';
import type { RoleId } from '../characters/cast';
import { hazardExtras } from './neighbours';

export type HazardKind =
  | 'centola' | 'polbo' | 'necoras' | 'berberechos' | 'percebes' | 'navallas'
  | 'balbina' | 'remedios' | 'fuco' | 'moncho' | 'pementos' | 'lector'
  | 'herminia' | 'peliqueiro' | 'chelo';
export type ChaserKind = 'xabaril' | 'cans';
export type HelperKind = 'farruco' | 'quico';

export interface Troupe {
  count: number;
  spots: readonly (readonly [along: number, across: number, turn: number])[];
}

export interface KindLook {
  role: RoleId;
  idle: string;
  warning: string;
  active: string;
  activeHigh?: string;
  fade?: number;
  size?: number;
  across?: number;
  faces: 'camera' | 'across' | 'corridor';
  troupe?: Troupe;
  rides?: boolean;
  turns?: boolean;
  wave?: boolean;
  throws?: 'forwards' | 'bothWays';
}

const rows = (alongs: readonly number[], across: readonly number[]): Troupe => {
  const spots = alongs.flatMap((along, row) => across.map((side) => [along, side + (row % 2) * 0.22, (along + side) * 0.4] as const));
  return { count: spots.length, spots };
};

const COCKLES = rows([-4.2, -3.15, -2.1, -1.05, 0, 1.05, 2.1, 3.15, 4.2], [-0.88, 0, 0.72]);
const RAZORS = rows([-0.26, 0.26], [-1, -0.5, 0, 0.5]);
const BARNACLES: Troupe = {
  count: 6,
  spots: [[-2.4, -1.05, 0.2], [0.1, -1.05, -0.2], [2.5, -1.05, 0.1], [-1.2, 1.08, 3], [1.3, 1.08, 3.3], [3.5, 1.08, 3.1]],
};
const CRABS: Troupe = { count: 3, spots: [[0, -0.72, 0], [0, 0, 0], [0, 0.72, 0]] };

export const KIND_LOOKS: Record<HazardKind, KindLook> = {
  centola: { role: 'centola', idle: 'idle', warning: 'warning', active: 'sit', fade: 0.3, faces: 'corridor' },
  polbo: { role: 'polbo', idle: 'asleep', warning: 'warning', active: 'watching', faces: 'camera' },
  necoras: { role: 'necoras', idle: 'idle', warning: 'warning', active: 'raise', faces: 'corridor', troupe: CRABS, rides: true, size: 1.25 },
  berberechos: { role: 'berberechos', idle: 'idle', warning: 'warning', active: 'bite', faces: 'camera', troupe: COCKLES },
  percebes: { role: 'percebes', idle: 'idle', warning: 'warning', active: 'hide', faces: 'camera', troupe: BARNACLES, wave: true, throws: 'forwards' },
  navallas: { role: 'navallas', idle: 'idle', warning: 'warning', active: 'out', faces: 'camera', troupe: RAZORS },
  balbina: { role: 'balbina', idle: 'idle', warning: 'warning', active: 'spin', faces: 'camera', size: 1.2, throws: 'bothWays' },
  remedios: { role: 'remedios', idle: 'idle', warning: 'warning', active: 'peel', faces: 'across', across: -1.12 },
  fuco: { role: 'fuco', idle: 'idle', warning: 'warning', active: 'taut', faces: 'across', across: -1.25 },
  moncho: { role: 'moncho', idle: 'idle', warning: 'warning', active: 'turnLow', activeHigh: 'turnHigh', faces: 'corridor', turns: true, across: -0.95 },
  pementos: { role: 'pementos', idle: 'idle', warning: 'warning', active: 'flame', faces: 'camera', size: 1.25 },
  lector: { role: 'lector', idle: 'idle', warning: 'warning', active: 'low', activeHigh: 'double', faces: 'across', across: -1.25 },
  herminia: { role: 'herminia', idle: 'idle', warning: 'stop', active: 'stop', faces: 'camera', size: 1.2, across: -0.72 },
  peliqueiro: { role: 'peliqueiro', idle: 'idle', warning: 'warning', active: 'run', faces: 'corridor', rides: true, size: 1.2 },
  chelo: { role: 'chelo', idle: 'idle', warning: 'warning', active: 'drive', faces: 'corridor', rides: true },
};

const KIND_OF_MECHANIC: Partial<Record<string, HazardKind>> = {
  spikes: 'navallas', gate: 'centola', bar: 'moncho', fire: 'pementos', laser: 'lector',
  dance: 'balbina', gaze: 'polbo', greeting: 'herminia', patrol: 'necoras', sinking: 'berberechos', wave: 'percebes', convoy: 'peliqueiro',
};

export function mechanicNameOf(hazard: Hazard): string {
  const mechanic = mechanicOf(hazard.variant);
  return Object.entries(MECHANICS).find(([, known]) => (known as unknown) === mechanic)?.[0] ?? '';
}

export function lookOfHazard(hazard: Hazard): KindLook | null {
  const { kind } = hazardExtras(hazard);
  if (kind !== undefined && kind in KIND_LOOKS) return KIND_LOOKS[kind as HazardKind];
  const known = KIND_OF_MECHANIC[mechanicNameOf(hazard)];
  return known ? KIND_LOOKS[known] : null;
}
