import { Vector3 } from 'three';
import { SIDES } from '../limbs';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const NASAS_MORPHS = ['blink', 'fold'] as const;

const HALF = 0.27;
const DEEP = 0.25;
const TALL = 0.5;
const FLOOR = 0.08;
const FLAT = 0.2;
const NET = 0x2a8678;
const RIM = 0xf08b3f;
const DARK = 0x24304f;
const CORD = 0xf2e4c4;

export const NASAS_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'lid', parent: 'root', at: [0, FLOOR, -DEEP] },
];

const arch = (u: number, size = 1): readonly [x: number, y: number] => {
  const turn = u * Math.PI;
  return [Math.cos(turn) * HALF * size, FLOOR + Math.sin(turn) ** 0.8 * TALL * size];
};

const cage = (sculpt: Sculpt): void => {
  sculpt.grid({ columns: 8, rows: 2, bone: 'lid', shade: 0.5, color: NET, at: (u, v) => new Vector3(...arch(u), DEEP - v * DEEP * 2) });
  sculpt.grid({ columns: 6, rows: 1, bone: 'lid', color: NET, at: (u, v) => new Vector3(...arch(u, 1 - v), -DEEP) });
  for (const [z, color, thick] of [[DEEP, RIM, 0.034], [0, CORD, 0.022], [-DEEP, RIM, 0.022]]) sculpt.loft({ sides: 4, bone: 'lid', front: [0, 0, 1], color, stations: Array.from({ length: 7 }, (_, index) => ({ at: [...arch(index / 6), z], x: thick, z: thick })) });
  for (const u of [0.18, 0.39, 0.61, 0.82]) sculpt.loft({ sides: 3, bone: 'lid', front: [0, 1, 0], color: CORD, stations: [DEEP, -DEEP].map((z) => ({ at: [...arch(u, 1.02), z], x: 0.018, z: 0.018 })) });
};

const mouth = (sculpt: Sculpt): void => {
  sculpt.grid({ columns: 8, rows: 1, bone: 'lid', color: DARK, shade: 0, at: (u, v) => new Vector3(...arch(1 - u, 1 - v), DEEP - 0.03) });
  for (const x of [-0.13, 0, 0.13]) sculpt.loft({ sides: 4, bone: 'lid', front: [0, 0, 1], color: TONES.white, shade: 0.2, stations: [{ at: [x, FLOOR + 0.3 - Math.abs(x) * 0.5, DEEP], x: 0.05, z: 0.03 }, { at: [x, FLOOR + 0.14 - Math.abs(x) * 0.5, DEEP + 0.03], x: 0, z: 0 }] });
  for (const side of SIDES) beadEye(sculpt, { bone: 'lid', at: [side * 0.11, FLOOR + TALL - 0.01, DEEP - 0.03], size: 0.085, lid: RIM, turn: side * 0.1, tilt: 0.4 });
};

const tray = (sculpt: Sculpt): void => {
  sculpt.box([0, 0.045, 0], [HALF * 2 + 0.06, 0.07, DEEP * 2 + 0.06], { bone: 'root', color: TONES.wood });
  for (const x of [-0.15, 0.15]) sculpt.loft({ sides: 4, bone: 'root', front: [0, 0, 1], color: TONES.white, shade: 0.2, stations: [{ at: [x, FLOOR, DEEP], x: 0.05, z: 0.035 }, { at: [x, FLOOR + 0.13, DEEP + 0.02], x: 0, z: 0 }] });
};

export function sculptNasas(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  tray(sculpt);
  sculpt.moved('fold', ([x, y, z]) => [x, FLOOR + (y - FLOOR) * FLAT, z], (lid) => {
    cage(lid);
    mouth(lid);
  });
  return sculpt;
}
