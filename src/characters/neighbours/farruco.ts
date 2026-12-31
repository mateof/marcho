import { Color } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { arm, FRONT, hand, patch, SIDES, torso } from '../limbs';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { pipes } from '../wardrobe/extras';
import { seatedLegs } from './seated';

const HAIR = 0x7a4428;
const STREAK = 0xa8683c;
const SHIRT = 0xfff2dc;

const FACE: FaceSpec = {
  skin: 0xf0a884,
  blush: 0xe85a4a,
  jaw: 1.12,
  chin: 0.02,
  eye: { x: 0.33, y: 0.04, width: 0.21, height: 0.235, iris: 0x3f8f6a, lid: 0.78, lash: 0 },
  brow: { color: HAIR, y: 0.41, length: 0.42, thickness: 0.036, arch: 0.1, tilt: 0.05 },
  nose: { width: 0.06, height: 0.054, depth: 0.07, y: -0.14 },
  smile: { width: 0.22, curve: 0.08, skew: 0, y: -0.52, color: 0x9a3040 },
};

const BAG: Point = [0.05, 0.6, 0.25];

const bag = (sculpt: Sculpt): void => {
  const green = new Color(0x3fae5f);
  const deep = new Color(0x1f6e42);
  const swell = ([x, y, z]: Point): Point => [BAG[0] + (x - BAG[0]) * 1.24, BAG[1] + (y - BAG[1]) * 1.34, BAG[2] + (z - BAG[2] + 0.1) * 1.3 - 0.1];
  sculpt.moved('prop', swell, (piece) => {
    piece.blob(BAG, [0.24, 0.15, 0.13], 10, 6, { bone: 'chest', glow: 0.12, color: ({ u, v }) => green.clone().lerp(deep, Math.round(u * 10) % 2 ? 0.5 : v > 0.45 && v < 0.55 ? 0.3 : 0) });
  });
  for (const x of [-0.13, 0.23]) sculpt.blob([x, 0.6, 0.27], [0.03, 0.05, 0.05], 5, 3, { bone: 'chest', color: 0xffc22e });
  pipes(sculpt, 'chest', [0.24, 0.66, 0.2], [[0.7, 1.26, 0.02], [0.6, 0.98, 0.2]]);
  sculpt.loft({ sides: 5, bone: 'chest', color: 0x3a2430, front: [1, 0, 0], stations: [{ at: [0.02, 0.69, 0.32], x: 0.015, z: 0.015 }, { at: [0.0, 0.9, 0.37], x: 0.013, z: 0.013 }] });
  sculpt.loft({ sides: 5, bone: 'chest', front: [0, 0, 1], color: ({ v }) => new Color(v > 0.7 ? 0xffd98a : 0x3a2430), stations: [{ at: [-0.1, 0.59, 0.33], x: 0.016, z: 0.016 }, { at: [-0.15, 0.42, 0.4], x: 0.02, z: 0.02 }, { at: [-0.156, 0.39, 0.412], x: 0.036, z: 0.036 }] });
};

const barrel = (sculpt: Sculpt): void => {
  const stave = new Color(0xb8763f);
  const gap = new Color(0x8a5230);
  sculpt.loft({
    sides: 14,
    bone: 'stand',
    color: ({ u, v }) => (v > 0.99 || (v > 0.19 && v < 0.31) ? new Color(0x5f5a72) : stave.clone().lerp(gap, (Math.round(u * 14) % 2) * 0.6)),
    stations: [{ at: [0, 0, -0.04], x: 0.25, z: 0.25 }, { at: [0, 0.1, -0.04], x: 0.29, z: 0.29 }, { at: [0, 0.24, -0.04], x: 0.29, z: 0.29 }, { at: [0, 0.335, -0.04], x: 0.25, z: 0.25 }],
  });
  sculpt.loft({ sides: 14, bone: 'stand', color: 0xd9a35c, stations: [{ at: [0, 0.325, -0.04], x: 0.25, z: 0.25 }, { at: [0, 0.326, -0.04], x: 0, z: 0 }] });
};

export function sculptFarruco(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xf0806a).mouths('even');
  hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.03, columns: 14, rows: 1, flare: (around) => (Math.abs(around) < 1.15 ? -0.05 : 0.01), line: (around) => (Math.abs(around) < 1.15 ? 0.5 : -0.38) });
  sculpt.blob([0, 1.215, -0.02], [0.312, 0.243, 0.292], 14, 6, { bone: 'head', color: 0xf6b896, shade: 0.2 });
  for (const side of SIDES) {
    const path = [[0.02, -0.28, 0.04], [0.24, -0.38, 0.06], [0.5, -0.34, 0.1], [0.72, -0.12, 0.13], [0.66, 0.08, 0.13], [0.52, 0.02, 0.12]].map(([across, up, lift]) => onHead(side * across, up, lift, FACE)).map(({ x, y, z }) => [x, y, z] as const);
    lock(sculpt, { points: path, sizes: [0.034, 0.06, 0.048, 0.036, 0.024, 0], color: HAIR, tip: STREAK, front: [0, 0, 1], sides: 5 });
  }
  torso(sculpt, SHIRT, { from: 1, lift: 0.008 });
  patch(sculpt, [FRONT + 0.07, FRONT + 0.93], [0.48, 0.81], 0.018, 10, 2, { color: ({ u, v }) => new Color(u < 0.05 || u > 0.95 || v < 0.05 ? 0xffc22e : 0x8a2f4a) });
  for (const side of SIDES) {
    arm(sculpt, side, [0.066, 0.084, 0.086, 0.078, 0.056], SHIRT);
    arm(sculpt, side, [0.05, 0.038, 0.02], FACE.skin, {}, 4);
    hand(sculpt, side, FACE.skin);
  }
  bag(sculpt);
  seatedLegs(sculpt, 0x3a3a5e, 0x6a3d2c);
  barrel(sculpt);
  return sculpt;
}
