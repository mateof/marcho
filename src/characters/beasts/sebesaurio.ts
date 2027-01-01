import { Color } from 'three';
import { beadEye } from '../creatures/eyes';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt, type Spot } from '../Sculpt';
import { TONES } from '../tones';
import { beastBones, type Frame } from './frame';

const LEAF = new Color(0x4f9440);
const SHADE = new Color(0x2f6a3a);
const SPROUT = new Color(0xb4dc5a);
const BELLY = new Color(0x93c65c);
const CLAY = new Color(0xd0693c);
const RIM = new Color(0xe88a55);
const SOIL = 0x5a3a2e;
const TWIG = 0x7a5232;
const LIGHTS = [0xffc22e, 0xff5a4a, 0x6fc8ff] as const;

const FRAME: Frame = {
  body: [0, 0.56, 0],
  neck: [0, 1.14, 0.12],
  jaw: [0, 1.26, 0.4],
  ears: [0, 1.56, 0.2],
  tail: [0, 0.8, -0.2],
  leg: { x: 0.17, y: 0.36, front: 0, back: 0.02 },
};
const ARM: Point = [0.28, 0.98, 0.26];
const ARMS = ['legFL', 'legFR'];

export const SEBESAURIO_BONES: readonly BoneSpec[] = beastBones(FRAME).map((bone) => (ARMS.includes(bone.name) ? { ...bone, at: [Math.sign(bone.at[0]) * ARM[0], ARM[1], ARM[2]] } : bone));

const leafy = ({ u, v, x, y, z }: Spot): Color => LEAF.clone().lerp(SHADE, (Math.round(u * 13 + v * 11) % 3) * 0.3).lerp(SPROUT, Math.max(0, Math.sin(x * 31 + y * 23 + z * 17) - 0.55) * 0.9);

const leaf = (sculpt: Sculpt, bone: string, [x, y, z]: Point, [aside, up, ahead]: Point, size: number): void => {
  sculpt.loft({ sides: 3, bone, front: [0.1, 0, 1], shade: 0.4, color: ({ v }) => LEAF.clone().lerp(SPROUT, 0.25 + v * 0.75), stations: [{ at: [x, y, z], x: size * 0.16, z: size * 0.1 }, { at: [x + aside * size * 0.5, y + up * size * 0.5, z + ahead * size * 0.5], x: size * 0.38, z: size * 0.18 }, { at: [x + aside * size, y + up * size, z + ahead * size], x: 0, z: 0 }] });
};

const pot = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 12,
    bone: 'body',
    color: ({ v }) => (v > 0.45 ? RIM.clone() : CLAY.clone()),
    stations: [{ at: [0, 0.3, 0], x: 0, z: 0 }, { at: [0, 0.3, 0], x: 0.27, z: 0.27 }, { at: [0, 0.58, 0], x: 0.37, z: 0.37 }, { at: [0, 0.58, 0], x: 0.43, z: 0.43 }, { at: [0, 0.71, 0], x: 0.45, z: 0.45 }, { at: [0, 0.71, 0], x: 0.37, z: 0.37 }],
  });
  sculpt.loft({ sides: 12, bone: 'body', color: SOIL, stations: [{ at: [0, 0.68, 0], x: 0.39, z: 0.39 }, { at: [0, 0.7, 0], x: 0, z: 0 }] });
};

const torso = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 10,
    bone: 'body',
    color: (spot) => (spot.z > 0.16 && Math.abs(spot.x) < 0.2 ? BELLY.clone() : leafy(spot)),
    stations: [{ at: [0, 0.66, 0], x: 0.26, z: 0.25 }, { at: [0, 0.82, 0], x: 0.36, z: 0.33 }, { at: [0, 1, 0.04], x: 0.35, z: 0.31 }, { at: [0, 1.16, 0.1], x: 0.27, z: 0.25 }, { at: [0, 1.28, 0.16], x: 0.2, z: 0.2 }, { at: [0, 1.32, 0.18], x: 0, z: 0 }],
  });
  for (let index = 0; index < 9; index++) {
    const turn = ((index + 0.5) / 9) * TAU;
    const [x, z] = [Math.sin(turn), Math.cos(turn)];
    const rise = 0.84 + (index % 3) * 0.12;
    if (z < 0.6) leaf(sculpt, 'body', [x * 0.31, rise, z * 0.27], [x * 0.8, 0.55, z * 0.8], 0.17);
  }
  for (let index = 0; index < 7; index++) {
    const turn = ((index - 3) / 7) * TAU;
    sculpt.blob([Math.sin(turn) * 0.28, 1.13 - Math.cos(turn) * 0.05, 0.1 + Math.cos(turn) * 0.27], [0.065, 0.07, 0.065], 4, 3, { bone: 'body', color: LIGHTS[index % LIGHTS.length], glow: 0.7, shade: 0 });
  }
};

const head = (sculpt: Sculpt): void => {
  sculpt.blob([0, 1.4, 0.28], [0.29, 0.24, 0.28], 10, 6, { bone: 'head', color: leafy });
  sculpt.loft({ sides: 10, bone: 'head', front: [0, 1, 0], color: (spot) => (spot.v > 0.7 ? LEAF.clone().lerp(SPROUT, 0.45) : leafy(spot)), stations: [{ at: [0, 1.36, 0.36], x: 0.25, z: 0.16 }, { at: [0, 1.345, 0.62], x: 0.23, z: 0.125 }, { at: [0, 1.345, 0.8], x: 0.2, z: 0.12 }, { at: [0, 1.34, 0.86], x: 0.12, z: 0.07 }, { at: [0, 1.34, 0.865], x: 0, z: 0 }] });
  sculpt.loft({ sides: 10, bone: 'jaw', front: [0, 1, 0], color: ({ y }) => (y > 1.235 ? new Color(0xb8405a) : BELLY.clone()), stations: [{ at: [0, 1.2, 0.34], x: 0.19, z: 0.07 }, { at: [0, 1.2, 0.6], x: 0.2, z: 0.06 }, { at: [0, 1.2, 0.76], x: 0.15, z: 0.055 }, { at: [0, 1.2, 0.8], x: 0, z: 0 }] });
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'head', at: [side * 0.17, 1.55, 0.4], size: 0.13, lid: 0x3f7f3a, iris: 0xff9a1f, turn: side * 0.18, tilt: 0.25, rest: 0.55 });
    sculpt.blob([side * 0.07, 1.43, 0.82], [0.03, 0.025, 0.025], 5, 2, { bone: 'head', color: SHADE.getHex() });
    for (const z of [0.52, 0.64, 0.76]) sculpt.loft({ sides: 4, bone: 'head', color: TONES.white, shade: 0.2, stations: [{ at: [side * (0.215 - (z - 0.52) * 0.14), 1.3, z], x: 0.035, z: 0.035 }, { at: [side * (0.215 - (z - 0.52) * 0.14), 1.2, z], x: 0, z: 0 }] });
  }
  leaf(sculpt, 'ears', [0, 1.6, 0.26], [0, 1, 0.15], 0.24);
  for (const side of SIDES) leaf(sculpt, 'ears', [side * 0.08, 1.58, 0.18], [side * 0.7, 0.8, -0.3], 0.22);
};

const back = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 8, bone: 'tail', front: [0, 1, 0], color: leafy, stations: [{ at: [0, 0.86, -0.18], x: 0.2, z: 0.17 }, { at: [0, 0.84, -0.46], x: 0.17, z: 0.14 }, { at: [0, 0.7, -0.68], x: 0.11, z: 0.1 }, { at: [0, 0.68, -0.86], x: 0.06, z: 0.055 }, { at: [0, 0.74, -0.96], x: 0, z: 0 }] });
  for (const [bone, y, z, size] of [['head', 1.5, 0.06, 0.24], ['body', 1.22, -0.08, 0.28], ['body', 1.04, -0.22, 0.3], ['tail', 0.94, -0.38, 0.26], ['tail', 0.84, -0.58, 0.22], ['tail', 0.74, -0.76, 0.17]] as const) leaf(sculpt, bone, [0, y, z], [0, 0.8, -0.6], size);
};

const limbs = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    const [arm, leg] = side > 0 ? ['legFL', 'legBL'] : ['legFR', 'legBR'];
    sculpt.loft({ sides: 5, bone: arm, front: [0, 0, 1], color: TWIG, stations: [{ at: [side * 0.26, 0.99, 0.24], x: 0.045, z: 0.045 }, { at: [side * 0.35, 0.93, 0.36], x: 0.034, z: 0.034 }, { at: [side * 0.31, 0.95, 0.47], x: 0.028, z: 0.028 }] });
    for (const lean of SIDES) leaf(sculpt, arm, [side * 0.31, 0.95, 0.46], [lean * 0.6, 0.2, 0.7], 0.14);
    sculpt.loft({ sides: 7, bone: leg, color: leafy, stations: [{ at: [side * 0.15, 0.36, 0], x: 0.12, z: 0.12 }, { at: [side * 0.18, 0.2, -0.01], x: 0.1, z: 0.1 }, { at: [side * 0.18, 0.08, 0], x: 0.09, z: 0.1 }] });
    sculpt.blob([side * 0.18, 0.065, 0.07], [0.12, 0.065, 0.17], 7, 3, { bone: leg, color: leafy });
    for (const toe of [-0.07, 0, 0.07]) sculpt.blob([side * 0.18 + toe, 0.05, 0.22], [0.035, 0.04, 0.04], 5, 2, { bone: leg, color: SPROUT.getHex() });
  }
};

const sheepBush = (sculpt: Sculpt): void => {
  for (const [x, y, z, size] of [[0, 0.46, -0.2, 0.34], [-0.15, 0.48, 0.1, 0.28], [0.17, 0.52, 0.06, 0.28]]) sculpt.blob([x, y, z], [size, size * 0.9, size], 6, 4, { bone: 'ground', color: leafy });
  sculpt.blob([0, 0.62, 0.42], [0.17, 0.19, 0.2], 6, 4, { bone: 'ground', color: BELLY.getHex() });
  leaf(sculpt, 'ground', [0, 0.56, -0.5], [0, 0.4, -0.9], 0.2);
  for (const side of SIDES) {
    leaf(sculpt, 'ground', [side * 0.13, 0.7, 0.38], [side, -0.15, 0], 0.24);
    sculpt.blob([side * 0.07, 0.67, 0.59], [0.03, 0.035, 0.02], 5, 2, { bone: 'ground', color: TONES.outline });
    for (const z of [-0.26, 0.16]) sculpt.loft({ sides: 5, bone: 'ground', color: TWIG, stations: [{ at: [side * 0.18, 0, z], x: 0.05, z: 0.05 }, { at: [side * 0.18, 0.3, z], x: 0.045, z: 0.045 }] });
  }
};

export function sculptSebesaurio(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.vanishing('gone', [0, 0.3, 0], (dinosaur) => {
    pot(dinosaur);
    torso(dinosaur);
    head(dinosaur);
    back(dinosaur);
    limbs(dinosaur);
  });
  sculpt.hidden('gone', [0, 0.3, 0], sheepBush);
  return sculpt;
}
