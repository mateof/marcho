import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec } from '../face';
import { TAU } from '../math';
import { HEAD, type BoneSpec, type Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';

const RIM = 0.4;
const SKIN = new Color(0xe5607e);
const DARK = new Color(0xb03a72);
const SUCKER = new Color(0xffd2c0);

export const ARM_TURNS = [0.5, 1.2, 2.1, 3.05, 4.05, 4.95, 5.6] as const;

const rimPoint = (turn: number, reach: number, height: number): Point => [Math.sin(turn) * reach, height, Math.cos(turn) * reach];

export const POLBO_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'stand', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, 0.4, 0] },
  { name: 'crown', parent: 'head', at: [0, 1.0, -0.05] },
  { name: 'cover', parent: 'root', at: [-0.24, 0.42, 0.24] },
  ...ARM_TURNS.map((turn, index) => ({ name: `arm${index}`, parent: 'root', at: rimPoint(turn, 0.34, 0.44) })),
];

const FACE: FaceSpec = {
  skin: 0xe5607e,
  blush: 0xff8f7a,
  ears: false,
  eye: { x: 0.4, y: 0.06, width: 0.27, height: 0.29, iris: 0xf2a922, lid: 0.55, lash: 0, shadow: 0xc24a78 },
  brow: { color: 0x8c2c62, y: 0.47, length: 0.4, thickness: 0.026, arch: 0.05, tilt: 0.02 },
  nose: { width: 0, height: 0, depth: 0, y: 0 },
  smile: { width: 0.17, curve: 0.06, skew: 0.03, y: -0.38, color: 0x6a1a48 },
};

const tentacle = (sculpt: Sculpt, bone: string, points: readonly Point[], size: number, inward: Point): void => {
  const last = points.length - 1;
  sculpt.loft({
    sides: 6,
    bone,
    front: inward,
    color: ({ u, v }) => {
      const under = Math.abs(u - 0.25) < 0.1;
      if (under) return SUCKER.clone().lerp(SKIN, (Math.round(v * last) % 2) * 0.35);
      return SKIN.clone().lerp(DARK, (1 - v) * 0.35 + (Math.round(v * last) % 2) * 0.12);
    },
    stations: points.map((at, index) => {
      const thick = index === last ? 0 : size * (1 - (index / last) ** 1.3 * 0.72);
      return { at, x: thick, z: thick * 0.85 };
    }),
  });
};

const curled = (turn: number, size: number, lean: number): Point[] => {
  const path: (readonly [reach: number, height: number, drift: number])[] = [
    [0.2, 0.36, 0],
    [0.33, 0.47, 0],
    [0.43, 0.46, 0.02],
    [0.475, 0.35, 0.06],
    [0.475, 0.2, 0.14],
    [0.5, 0.09, 0.26],
    [0.59, 0.06, 0.4],
    [0.65, 0.12, 0.5],
    [0.62, 0.19, 0.52],
    [0.565, 0.17, 0.5],
    [0.575, 0.125, 0.48],
  ];
  return path.map(([reach, height, drift]) => rimPoint(turn + drift * lean, reach * size, height));
};

const pot = (sculpt: Sculpt): void => {
  const copper = new Color(0xd9803c);
  const shine = new Color(0xffc27a);
  const soot = new Color(0x7a3c34);
  sculpt.loft({
    sides: 16,
    bone: 'stand',
    color: ({ v, u }) => (v < 0.2 ? soot.clone() : copper.clone().lerp(shine, v > 0.65 && v < 0.85 ? 0.9 : (Math.round(u * 16) % 3 === 0 ? 0.3 : 0))),
    stations: [
      { at: [0, 0.02, 0], x: 0, z: 0 },
      { at: [0, 0.02, 0], x: 0.25, z: 0.25 },
      { at: [0, 0.12, 0], x: 0.36, z: 0.36 },
      { at: [0, 0.32, 0], x: 0.375, z: 0.375 },
      { at: [0, 0.38, 0], x: 0.35, z: 0.35 },
      { at: [0, 0.4, 0], x: RIM, z: RIM },
      { at: [0, 0.425, 0], x: RIM, z: RIM },
      { at: [0, 0.425, 0], x: 0.345, z: 0.345 },
      { at: [0, 0.37, 0], x: 0.335, z: 0.335 },
    ],
  });
  sculpt.loft({ sides: 12, bone: 'stand', color: 0x2f9fb0, shade: 0, glow: 0.12, stations: [{ at: [0, 0.385, 0], x: 0.34, z: 0.34 }, { at: [0, 0.39, 0], x: 0, z: 0 }] });
  for (const side of [-1, 1]) {
    const ring: Point[] = [[side * 0.36, 0.3, -0.09], [side * 0.45, 0.31, -0.08], [side * 0.49, 0.3, 0], [side * 0.45, 0.31, 0.08], [side * 0.36, 0.3, 0.09]];
    sculpt.loft({ sides: 5, bone: 'stand', front: [0, 1, 0], color: 0x9a5630, stations: ring.map((at) => ({ at, x: 0.02, z: 0.02 })) });
  }
};

const mantle = (sculpt: Sculpt): void => {
  sculpt.grid({
    columns: 12,
    rows: 6,
    bone: ({ y }) => {
      const share = Math.min(1, Math.max(0, (y - 0.95) / 0.35));
      return [['head', 1 - share], ['crown', share]];
    },
    color: ({ y, u }) => SKIN.clone().lerp(DARK, Math.max(0, y - 1.0) * 1.1 + (Math.round(u * 12) % 3 === 0 ? 0.12 : 0)),
    at: (u, v) => {
      const turn = u * TAU;
      const rise = (v - 0.5) * Math.PI;
      const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
      const wide = 0.4 - Math.max(0, Math.sin(rise)) * 0.03;
      return new Vector3(Math.cos(turn) * ring * wide, 1.06 + Math.sin(rise) * 0.36, -0.13 + Math.sin(turn) * ring * 0.36);
    },
  });
  for (const [x, y, z, size] of [[0.19, 1.3, 0.06, 0.055], [0.06, 1.345, 0.055, 0.035], [0.29, 1.2, 0.055, 0.036], [-0.23, 1.26, 0.07, 0.045]]) {
    sculpt.blob([x, y, z], [size, size, size * 0.6], 6, 3, { bone: 'crown', color: 0xff9a94 });
  }
};

export function sculptPolbo(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  const face = new Sculpt(detail);
  new FaceSculptor(face, FACE).head().mouths('even');
  sculpt.merge(face.scaled(1.18, [HEAD.x, HEAD.y, HEAD.z], [0, 0.78, 0.04]));
  mantle(sculpt);
  sculpt.loft({ sides: 10, bone: 'head', color: () => SKIN.clone().lerp(DARK, 0.25), stations: [{ at: [0, 0.36, 0], x: 0.27, z: 0.27 }, { at: [0, 0.55, 0.01], x: 0.25, z: 0.25 }] });
  pot(sculpt);
  ARM_TURNS.forEach((turn, index) => {
    const lean = index % 2 ? -1 : 1;
    tentacle(sculpt, `arm${index}`, curled(turn, 1, lean), 0.078, [Math.cos(turn), 0.02, -Math.sin(turn)]);
  });
  tentacle(sculpt, 'cover', [[-0.2, 0.36, 0.2], [-0.27, 0.47, 0.32], [-0.31, 0.6, 0.41], [-0.27, 0.74, 0.445], [-0.17, 0.83, 0.455], [-0.08, 0.84, 0.46], [-0.05, 0.79, 0.475], [-0.09, 0.765, 0.485], [-0.115, 0.79, 0.485]], 0.082, [0, 0, 1]);
  for (const [x, z, size, rise] of [[0.27, 0.17, 0.066, 0.49], [0.15, 0.31, 0.055, 0.47], [-0.03, 0.34, 0.07, 0.5], [0.33, 0.02, 0.05, 0.48], [0.07, 0.36, 0.036, 0.57], [0.29, 0.25, 0.03, 0.6]]) {
    sculpt.hidden('prop', [x, 0.36, z], (piece) => piece.blob([x, rise, z], [size, size, size], 5, 3, { bone: 'stand', color: 0xc9fbff, glow: 0.3, shade: 0.2 }));
  }
  return sculpt;
}
