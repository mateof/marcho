import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, belt, FRONT, hand, patch, SIDES, torso } from '../limbs';
import { type Detail, Sculpt } from '../Sculpt';
import { cane, chair } from './herminia';
import { seatedLegs } from './seated';

const SILVER = 0xf0edf5;
const SHADE = 0xbdb4cc;
const VEST = new Color(0x7a3f4a);
const LINING = new Color(0x57293a);

const FACE: FaceSpec = {
  skin: 0xeeae88,
  blush: 0xe06a58,
  jaw: 1.05,
  chin: 0.05,
  eye: { x: 0.33, y: 0.03, width: 0.21, height: 0.22, iris: 0x4f7fae, lid: 0.62, lash: 0 },
  brow: { color: SILVER, y: 0.38, length: 0.44, thickness: 0.034, arch: 0.08, tilt: 0 },
  nose: { width: 0.05, height: 0.046, depth: 0.064, y: -0.15 },
  smile: { width: 0.2, curve: 0.06, skew: 0.04, y: -0.5, color: 0x9a3444 },
};

const beret = (sculpt: Sculpt): void => {
  const felt = new Color(0x2a2f45);
  const light = new Color(0x4a5478);
  sculpt.loft({
    sides: 14,
    bone: 'head',
    front: [0, 0.35, 1],
    color: ({ u, v }) => felt.clone().lerp(light, v > 0.3 && v < 0.8 ? 0.25 + (Math.round(u * 14) % 2) * 0.12 : 0),
    stations: [
      { at: [0, 1.285, -0.005], x: 0.3, z: 0.28 },
      { at: [0, 1.33, -0.03], x: 0.31, z: 0.29 },
      { at: [-0.03, 1.375, -0.06], x: 0.4, z: 0.36 },
      { at: [-0.04, 1.44, -0.08], x: 0.33, z: 0.3 },
      { at: [-0.03, 1.47, -0.085], x: 0, z: 0 },
    ],
  });
  sculpt.loft({ sides: 4, bone: 'head', color: felt.getHex(), stations: [{ at: [-0.03, 1.46, -0.085], x: 0.018, z: 0.018 }, { at: [-0.02, 1.53, -0.09], x: 0.012, z: 0.012 }] });
};

const carnation = (sculpt: Sculpt): void => {
  for (const [x, y, size] of [[0, 0, 0.034], [0.026, 0.014, 0.024], [-0.024, 0.016, 0.024], [0.004, 0.032, 0.022]]) sculpt.blob([0.1 + x, 0.735 + y, 0.142], [size, size, 0.022], 5, 2, { bone: 'chest', color: size > 0.03 ? 0xe0304a : 0xff5a6a });
  sculpt.loft({ sides: 3, bone: 'chest', front: [0, 0, 1], color: 0x3f8f4a, stations: [{ at: [0.1, 0.715, 0.145], x: 0.007, z: 0.007 }, { at: [0.092, 0.65, 0.155], x: 0.005, z: 0.005 }] });
};

export function sculptAvelino(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xe88f72).mouths('even');
  hairCap(sculpt, { color: SILVER, streak: SHADE, lift: 0.024, columns: 14, rows: 2, flare: () => 0, line: (around) => (Math.abs(around) > 1.15 ? -0.36 : 0.9) });
  for (const side of SIDES) {
    const points = [[0.03, -0.29, 0.03], [0.22, -0.33, 0.045], [0.4, -0.27, 0.05], [0.52, -0.1, 0.05]].map(([across, up, lift]) => onHead(side * across, up, lift, FACE)).map(({ x, y, z }) => [x, y, z] as const);
    lock(sculpt, { points, sizes: [0.026, 0.044, 0.03, 0], color: SILVER, tip: SHADE, front: [0, 0, 1] });
  }
  beret(sculpt);
  torso(sculpt, 0xfffaf0, { from: 1, lift: 0.004 });
  patch(sculpt, [FRONT + 0.06, FRONT + 0.94], [0.49, 0.8], 0.02, 10, 3, { color: ({ u, v }) => VEST.clone().lerp(LINING, u < 0.05 || u > 0.95 || v < 0.05 ? 0.8 : (Math.round(u * 10) % 2) * 0.2) });
  belt(sculpt, [0.455, 0.5], 0.022, 0x4a3040);
  for (const height of [0.56, 0.63, 0.7]) sculpt.blob([0, height, 0.158], [0.012, 0.012, 0.01], 4, 2, { bone: 'chest', color: 0x8a6a7a });
  sculpt.loft({ sides: 8, bone: 'chest', color: 0xfffaf0, stations: [{ at: [0, 0.822, 0], x: 0.12, z: 0.105 }, { at: [0, 0.87, 0], x: 0.1, z: 0.092 }] });
  carnation(sculpt);
  for (const side of SIDES) {
    arm(sculpt, side, [0.062, 0.078, 0.076, 0.066, 0.056], ({ v }) => new Color(v > 0.9 ? 0xd9d2e6 : 0xfffaf0));
    arm(sculpt, side, [0.044, 0.036, 0.02], FACE.skin, {}, 4);
    hand(sculpt, side, FACE.skin);
  }
  seatedLegs(sculpt, 0x4a4f6e, 0x3a2430);
  chair(sculpt);
  cane(sculpt);
  sculpt.grid({ columns: 1, rows: 2, bone: 'chest', color: 0xffd257, at: (u, v) => new Vector3(-0.09 + u * 0.012 + v * 0.07, 0.6 - Math.sin(v * Math.PI) * 0.03, 0.166) });
  return sculpt;
}
