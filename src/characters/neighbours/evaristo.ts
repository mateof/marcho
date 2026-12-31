import { Color } from 'three';
import { beadEye } from '../creatures/eyes';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, belt, FRONT, hand, leg, patch, SIDES, torso } from '../limbs';
import { MORPHS } from '../morphs';
import { BODY_BONES, type BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { ankle, foot } from '../wardrobe/shoes';

const SILVER = 0xf4f0f6;
const SHADE = 0xb9b0c6;
const LINEN = new Color(0xfff4dc);
const CREASE = new Color(0xd9c49c);
const STRAW = new Color(0xfffaf0);
const WEAVE = new Color(0xcfc3b4);
const BAND = 0x2a2458;
const LEATHER = 0x9a4f2c;
const TEAL = 0x1f7f86;
const POSTCARDS = [0x4fc0d8, 0xffc22e, 0xe8604c, 0x6fbf5f];

export const EVARISTO_BONES: readonly BoneSpec[] = [
  ...BODY_BONES.filter(({ name }) => name !== 'skirt' && name !== 'back' && name !== 'hat'),
  { name: 'lid', parent: 'held', at: [0.397, 0.12, 0.03] },
  { name: 'parrot', parent: 'head', at: [0, 1.55, -0.03] },
];

export const EVARISTO_MORPHS = [...MORPHS, 'flap'] as const;

const FACE: FaceSpec = {
  skin: 0xc98a5c,
  blush: 0xc8543f,
  jaw: 1.02,
  chin: 0.05,
  eye: { x: 0.33, y: 0.03, width: 0.21, height: 0.23, iris: 0x3f6f4a, lid: 0.7, lash: 0 },
  brow: { color: SILVER, y: 0.38, length: 0.42, thickness: 0.034, arch: 0.12, tilt: -0.06 },
  nose: { width: 0.046, height: 0.05, depth: 0.068, y: -0.14 },
  smile: { width: 0.24, curve: 0.1, skew: 0.03, y: -0.54, color: 0x8a2f3a },
};

const linen = (folds: number) => ({ u, v }: { u: number; v: number }): Color => LINEN.clone().lerp(CREASE, v > 0.92 ? 0.7 : (Math.round(u * folds) % 2) * 0.22);

const panama = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 16,
    bone: 'head',
    color: ({ u, v }) => STRAW.clone().lerp(WEAVE, (Math.round(u * 16) % 2) * 0.3 + (v < 0.4 ? 0.5 : 0)),
    stations: [
      { at: [0, 1.33, -0.02], x: 0.28, z: 0.26 },
      { at: [0, 1.325, -0.02], x: 0.47, z: 0.42 },
      { at: [0, 1.35, -0.02], x: 0.475, z: 0.425 },
      { at: [0, 1.375, -0.025], x: 0.31, z: 0.285 },
    ],
  });
  sculpt.loft({ sides: 12, bone: 'head', color: BAND, stations: [{ at: [0, 1.36, -0.025], x: 0.325, z: 0.3 }, { at: [0, 1.46, -0.03], x: 0.302, z: 0.277 }] });
  sculpt.loft({
    sides: 12,
    bone: 'head',
    color: ({ u }) => STRAW.clone().lerp(WEAVE, (Math.round(u * 12) % 2) * 0.3),
    stations: [{ at: [0, 1.43, -0.03], x: 0.295, z: 0.27 }, { at: [0, 1.53, -0.035], x: 0.24, z: 0.215 }, { at: [0, 1.56, -0.035], x: 0.16, z: 0.13 }, { at: [0, 1.545, -0.035], x: 0, z: 0 }],
  });
};

const parrot = (sculpt: Sculpt): void => {
  const green = new Color(0x2fa84f);
  const lime = new Color(0xa8e04a);
  sculpt.loft({
    sides: 8,
    bone: 'parrot',
    color: ({ v }) => (v > 0.62 ? new Color(0xe23b3b) : green.clone().lerp(lime, v < 0.35 ? 0.7 : 0)),
    stations: [{ at: [0, 1.54, -0.03], x: 0, z: 0 }, { at: [0, 1.58, -0.035], x: 0.07, z: 0.07 }, { at: [0, 1.68, -0.03], x: 0.092, z: 0.09 }, { at: [0, 1.76, -0.01], x: 0.07, z: 0.07 }, { at: [0, 1.83, 0.005], x: 0.075, z: 0.078 }, { at: [0, 1.9, 0], x: 0, z: 0 }],
  });
  sculpt.loft({ sides: 5, bone: 'parrot', front: [1, 0, 0], color: 0xffc22e, stations: [{ at: [0, 1.845, 0.06], x: 0.04, z: 0.032 }, { at: [0, 1.82, 0.12], x: 0.028, z: 0.024 }, { at: [0, 1.775, 0.128], x: 0, z: 0 }] });
  sculpt.loft({ sides: 5, bone: 'parrot', front: [0, 1, 0], color: ({ v }) => new Color(0x2f6fd0).lerp(new Color(0xe23b3b), v), stations: [{ at: [0, 1.62, -0.09], x: 0.05, z: 0.022 }, { at: [0, 1.56, -0.24], x: 0.045, z: 0.018 }, { at: [0, 1.52, -0.38], x: 0, z: 0 }] });
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'parrot', at: [side * 0.052, 1.85, 0.048], size: 0.03, lid: 0xe23b3b, turn: side * 0.7 });
    sculpt.moved('flap', ([x, y, z]) => [x + side * (1.76 - y) * 1.1, 1.76 + (1.76 - y) * 0.55, z * 0.6], (piece) => piece.loft({ sides: 5, bone: 'parrot', front: [1, 0, 0], color: ({ v }) => new Color(0x2f6fd0).lerp(new Color(0xffc22e), v > 0.6 ? 0.9 : 0), stations: [{ at: [side * 0.088, 1.745, -0.02], x: 0.02, z: 0.014 }, { at: [side * 0.108, 1.68, -0.05], x: 0.06, z: 0.016 }, { at: [side * 0.1, 1.6, -0.1], x: 0.045, z: 0.014 }, { at: [side * 0.09, 1.54, -0.15], x: 0, z: 0 }] }));
  }
};

const suitcase = (sculpt: Sculpt): void => {
  for (const [bone, x] of [['held', 0.37], ['lid', 0.424]] as const) {
    sculpt.box([x, 0.25, 0.03], [0.054, 0.26, 0.44], { bone, color: LEATHER });
    for (const z of [-0.1, 0.16]) sculpt.box([x, 0.25, z], [0.062, 0.268, 0.036], { bone, color: 0xf0b83a });
  }
  sculpt.box([0.392, 0.405, 0.03], [0.03, 0.04, 0.13], { bone: 'held', color: 0x4a2430 });
  POSTCARDS.forEach((color, index) => sculpt.box([0.399, 0.19 + Math.floor(index / 2) * 0.12, -0.06 + (index % 2) * 0.18], [0.008, 0.1, 0.14], { bone: 'held', color, shade: 0.2, glow: 0.15 }));
  sculpt.box([0.396, 0.25, 0.03], [0.008, 0.22, 0.4], { bone: 'lid', color: 0xffb0a0, shade: 0.2, glow: 0.15 });
};

const moustache = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    const points = [[0.02, -0.3, 0.04], [0.2, -0.36, 0.055], [0.4, -0.32, 0.06], [0.56, -0.16, 0.06]].map(([across, up, lift]) => onHead(side * across, up, lift, FACE)).map(({ x, y, z }) => [x, y, z] as const);
    lock(sculpt, { points, sizes: [0.026, 0.044, 0.028, 0], color: SILVER, tip: SHADE, front: [0, 0, 1] });
  }
};

export function sculptEvaristo(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xdb7f5a).mouths('even');
  hairCap(sculpt, { color: SILVER, streak: SHADE, lift: 0.02, columns: 12, rows: 2, flare: () => 0, line: (around) => (Math.abs(around) > 1.15 ? -0.34 : 0.8) });
  moustache(sculpt);
  panama(sculpt);
  parrot(sculpt);
  torso(sculpt, linen(10), { from: 1, lift: 0.012 });
  sculpt.loft({ sides: 12, bone: 'hips', color: linen(12), stations: [{ at: [0, 0.345, 0], x: 0.222, z: 0.19 }, { at: [0, 0.43, 0], x: 0.208, z: 0.175 }, { at: [0, 0.5, 0], x: 0.192, z: 0.158 }] });
  patch(sculpt, [FRONT - 0.075, FRONT + 0.075], [0.5, 0.81], 0.022, 3, 2, { color: ({ v }) => new Color(v > 0.6 ? 0xffffff : TEAL) });
  for (const side of SIDES) sculpt.blob([side * 0.034, 0.812, 0.128], [0.036, 0.026, 0.016], 5, 2, { bone: 'chest', color: 0xe0304a });
  for (const height of [0.56, 0.63]) sculpt.blob([0, height, 0.17], [0.012, 0.012, 0.01], 4, 2, { bone: 'chest', color: 0xffd257 });
  belt(sculpt, [0.47, 0.5], 0.02, LEATHER);
  for (const side of SIDES) {
    arm(sculpt, side, [0.066, 0.082, 0.076, 0.066, 0.056], linen(6));
    arm(sculpt, side, [0.044, 0.036, 0.02], FACE.skin, {}, 4);
    hand(sculpt, side, FACE.skin, side > 0 ? 'fist' : 'relaxed');
    leg(sculpt, side, [[0.4, 0.098], [0.26, 0.086], [0.12, 0.084]], linen(6));
    ankle(sculpt, side, [[0.06, 0.058], [0.13, 0.05]], () => new Color(TEAL));
    foot(sculpt, side, [[-0.08, 0.044, 0, 0], [-0.066, 0.044, 0.052, 0.044], [0.07, 0.044, 0.068, 0.043], [0.145, 0.038, 0.05, 0.034], [0.162, 0.035, 0, 0]], ({ y, z }) => new Color(y < 0.022 ? 0x4a2430 : z > 0.07 ? LEATHER : 0xfffaf0));
  }
  sculpt.hidden('prop', [-0.376, 0.44, 0.03], (bun) => bun.blob([-0.376, 0.4, 0.075], [0.075, 0.06, 0.07], 7, 3, { bone: 'foreArmR', color: ({ v }) => new Color(0xf6cf8a).lerp(new Color(0xc9803a), v > 0.5 ? 0.8 : 0) }));
  suitcase(sculpt);
  return sculpt;
}
