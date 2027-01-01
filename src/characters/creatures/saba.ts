import { Color, Vector3 } from 'three';
import { SIDES } from '../limbs';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const SABA_MORPHS = ['blink', 'lift'] as const;

const LINE = 2.26;
const HEM = 0.07;
const GATHERED = 0.44;
const POLE = 1.17;
const LINEN = new Color(TONES.white);
const STRIPE = new Color(0x3f7fd0);
const PATCH = new Color(0xf08f9a);
const PEGS = [-0.72, 0, 0.72] as const;
const FACE = 0.3;

export const SABA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'linen', parent: 'root', at: [0, LINE, 0] },
  { name: 'pegs', parent: 'root', at: [0, LINE, 0] },
];

const drape = (u: number, v: number, isLifted: boolean): Vector3 => {
  const turn = -u * Math.PI * 2;
  const fold = 1 + Math.cos(turn * 9) * 0.2 * v;
  const spread = (isLifted ? 0.13 + Math.sin(v * Math.PI * 0.8) * 0.26 : 0.1 + v * 0.3) * fold;
  const wide = 1.02 - Math.abs(Math.cos(turn)) ** 8 * 0.05 * v;
  const fall = isLifted ? GATHERED : LINE - HEM;
  return new Vector3(Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** 0.6 * wide, LINE - v * fall + Math.cos(turn * 4) * 0.03 * v, Math.sin(turn) * spread + (isLifted ? v * 0.1 : 0));
};

const colourOf = (u: number, v: number): Color => {
  if (v > 0.97 || (v > 0.72 && v < 0.84)) return STRIPE.clone();
  const isPatch = v > 0.45 && v < 0.65 && ((u > 0.4 && u < 0.55) || u > 0.94 || u < 0.06);
  return isPatch ? PATCH.clone() : LINEN.clone();
};

const linen = (sculpt: Sculpt): void => {
  sculpt.grid({ columns: 36, rows: 8, bone: 'linen', shade: 0.6, glow: 0.08, color: ({ u, v }) => colourOf(u, v), at: (u, v) => drape(u, v, false), morphs: { lift: (u, v) => drape(u, v, true) } });
  const [down, up] = [drape(0.75, FACE, false), drape(0.75, FACE + 0.3, true)];
  sculpt.moved('lift', ([x, y, z]) => [x, y + up.y - down.y, z + up.z - down.z], (face) => {
    for (const side of SIDES) {
      beadEye(face, { bone: 'linen', at: [side * 0.2, down.y, down.z + 0.02], size: 0.15, lid: 0xbcd4e6, iris: STRIPE.getHex(), turn: side * 0.1, tilt: 0.2, rest: 0.5 });
      face.blob([side * 0.42, down.y - 0.17, down.z + 0.01], [0.1, 0.06, 0.04], 7, 3, { bone: 'linen', color: 0xffb9b0, shade: 0.2 });
    }
    face.blob([0, down.y - 0.2, down.z + 0.03], [0.085, 0.06, 0.05], 8, 4, { bone: 'linen', color: 0x8a3a5a, shade: 0.2 });
  });
};

const poles = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    const x = side * POLE;
    sculpt.loft({ sides: 6, bone: 'root', color: TONES.wood, stations: [{ at: [x, 0, 0], x: 0.07, z: 0.07 }, { at: [x, 1.2, 0], x: 0.055, z: 0.055 }, { at: [x, LINE + 0.14, 0], x: 0.05, z: 0.05 }, { at: [x, LINE + 0.16, 0], x: 0, z: 0 }] });
    sculpt.box([x, 0.08, 0], [0.24, 0.16, 0.3], { bone: 'root', color: 0xb8b2aa });
  }
  sculpt.box([0, LINE + 0.05, 0], [POLE * 2, 0.04, 0.04], { bone: 'root', color: TONES.outline });
};

const pegs = (sculpt: Sculpt): void => {
  PEGS.forEach((x, index) => {
    for (const face of SIDES) sculpt.box([x, LINE + 0.05, face * 0.07], [0.08, 0.28, 0.06], { bone: 'pegs', color: index === 1 ? 0xe0463f : TONES.gold, shade: 0.5 });
  });
};

export function sculptSaba(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  poles(sculpt);
  linen(sculpt);
  pegs(sculpt);
  return sculpt;
}
