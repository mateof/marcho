import { Color } from 'three';
import { SIDES } from '../limbs';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

const HOOK: Point = [0, 1.06, 0.3];
const BELL: Point = [0, 0.8, 0.3];
const SIZE = 0.21;
const RED = new Color(0xd02f45);
const WHITE = new Color(TONES.white);
const BOW = 0x2f9f6a;
const SLOT = 0x5a3a1a;
const CANE: readonly Point[] = [[0, 0.12, 0], [0, 0.26, 0], [0, 0.4, 0], [0, 0.54, 0], [0, 0.68, 0], [0, 0.82, 0], [0, 0.96, 0], [0, 1.1, 0.02], [0, 1.2, 0.1], [0, 1.22, 0.2], [0, 1.16, 0.28], HOOK];

export const BOLA_MORPHS = ['ring'] as const;

export const BOLA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'bell', parent: 'root', at: HOOK },
  { name: 'bow', parent: 'root', at: [0, 0.96, 0] },
];

const cane = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 8, bone: 'root', color: TONES.white, stations: [{ at: [0, 0, 0], x: 0.19, z: 0.19 }, { at: [0, 0.08, 0], x: 0.17, z: 0.17 }, { at: [0, 0.13, 0], x: 0, z: 0 }] });
  const stations = CANE.flatMap((at) => [at, at]).slice(1, -1).map((at) => ({ at, x: 0.058, z: 0.058 }));
  sculpt.loft({ sides: 6, bone: 'root', front: [1, 0, 0], shade: 0.5, color: ({ v }) => (Math.floor(Math.round(v * (stations.length - 1)) / 2) % 2 ? WHITE.clone() : RED.clone()), stations });
};

const bell = (sculpt: Sculpt): void => {
  const [x, y, z] = BELL;
  sculpt.blob(BELL, [SIZE, SIZE, SIZE], 8, 5, { bone: 'bell', color: ({ v }) => new Color(v < 0.5 ? 0xf0a81e : TONES.gold), glow: 0.14, shade: 0.6 });
  sculpt.loft({ sides: 9, bone: 'bell', color: TONES.paleGold, glow: 0.14, stations: [{ at: [x, y - 0.025, z], x: SIZE, z: SIZE }, { at: [x, y, z], x: SIZE * 1.12, z: SIZE * 1.12 }, { at: [x, y + 0.025, z], x: SIZE, z: SIZE }] });
  sculpt.box([x, y - 0.1, z + SIZE * 0.86], [0.035, 0.13, 0.05], { bone: 'bell', color: SLOT });
  for (const side of SIDES) sculpt.blob([x + side * 0.1, y + 0.08, z + SIZE * 0.78], [0.035, 0.035, 0.03], 5, 2, { bone: 'bell', color: SLOT });
  sculpt.box([x, y + SIZE + 0.03, z], [0.07, 0.07, 0.03], { bone: 'bell', color: TONES.gold });
};

const bow = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    sculpt.loft({ sides: 4, bone: 'bow', front: [0, 0, 1], color: BOW, glow: 0.08, stations: [{ at: [0, 0.96, 0.08], x: 0.03, z: 0.03 }, { at: [side * 0.18, 1.02, 0.08], x: 0.11, z: 0.05 }, { at: [side * 0.24, 1.02, 0.08], x: 0, z: 0 }] });
    sculpt.loft({ sides: 4, bone: 'bow', front: [0, 0, 1], color: 0x237a52, stations: [{ at: [side * 0.02, 0.95, 0.07], x: 0.03, z: 0.02 }, { at: [side * 0.13, 0.72, 0.08], x: 0.05, z: 0.015 }] });
  }
  sculpt.blob([0, 0.96, 0.1], [0.055, 0.055, 0.05], 6, 3, { bone: 'bow', color: BOW });
};

const ringing = (sculpt: Sculpt): void => {
  const [x, y, z] = BELL;
  for (const side of SIDES) {
    for (const lean of [-0.6, 0, 0.6]) {
      const at = (reach: number): Point => [x + side * Math.cos(lean) * reach, y + Math.sin(lean) * reach, z];
      sculpt.hidden('ring', at(SIZE), (piece) => piece.loft({ sides: 3, bone: 'root', front: [0, 0, 1], color: TONES.white, glow: 0.8, shade: 0, stations: [{ at: at(0.32), x: 0.035, z: 0.035 }, { at: at(0.48), x: 0.02, z: 0.02 }] }));
    }
  }
};

export function sculptBola(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  cane(sculpt);
  bell(sculpt);
  bow(sculpt);
  ringing(sculpt);
  return sculpt;
}
