import { Color } from 'three';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const REFACHO_MORPHS = ['blink', 'calm'] as const;

const MIDDLE = 0.62;
const HALF = 1.22;
const HAT: Point = [-0.82, 1.06, 0.12];
const UMBRELLA: Point = [0.8, 0.86, 0.1];
const MIST = new Color(0xc4e6f2);
const WHITE = new Color(0xf8fdff);
const CLOTH = 0xe0463f;
const CANE = 0x6b4a35;

export const REFACHO_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'swirl', parent: 'root', at: [0, MIDDLE, 0] },
  { name: 'papers', parent: 'root', at: [0, MIDDLE, 0] },
  { name: 'hat', parent: 'root', at: HAT },
  { name: 'umbrella', parent: 'root', at: UMBRELLA },
];

const shrunk = (around: Point, size: number) => ([x, y, z]: Point): Point => [x * 0.85, around[1] + (y - around[1]) * size, around[2] + (z - around[2]) * size];

const ribbon = (sculpt: Sculpt, phase: number, reach: number): void => {
  const cuts = 12;
  sculpt.loft({
    sides: 4,
    bone: 'swirl',
    front: [1, 0, 0],
    shade: 0.3,
    glow: 0.12,
    color: ({ u }) => MIST.clone().lerp(WHITE, u > 0.4 ? 1 : 0.2),
    stations: Array.from({ length: cuts + 1 }, (_, index) => {
      const share = index / cuts;
      const turn = phase + share * TAU * 1.25;
      const swell = Math.sin(share * Math.PI);
      const radius = reach * (0.55 + swell * 0.45);
      const thick = swell ** 0.6;
      return { at: [(share - 0.5) * 2 * HALF, MIDDLE + Math.sin(turn) * radius, Math.cos(turn) * radius] as Point, x: 0.035 * thick, z: 0.1 * thick };
    }),
  });
};

const face = (sculpt: Sculpt): void => {
  for (const [x, y, z, size] of [[0, 0.64, 0, 0.36], [-0.3, 0.52, -0.08, 0.25], [0.3, 0.54, -0.08, 0.26], [-0.14, 0.9, -0.1, 0.2], [0.16, 0.92, -0.08, 0.22]]) {
    sculpt.blob([x, y, z], [size, size * 0.9, size * 0.85], 8, 5, { bone: 'root', color: WHITE.getHex(), glow: 0.1, shade: 0.6 });
  }
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'root', at: [side * 0.15, 0.84, 0.2], size: 0.12, lid: 0x9fd0e4, iris: 0x2f7fa8, turn: side * 0.12, tilt: 0.4, rest: 0.55 });
    sculpt.blob([side * 0.24, 0.6, 0.24], [0.11, 0.09, 0.06], 7, 3, { bone: 'root', color: 0xffb3a8, shade: 0.2 });
  }
  sculpt.loft({ sides: 7, bone: 'root', front: [0, 1, 0], color: ({ v }) => new Color(v > 0.5 ? 0x3d5a66 : 0xe88a8a), stations: [{ at: [0, 0.6, 0.27], x: 0.11, z: 0.11 }, { at: [0, 0.6, 0.38], x: 0.09, z: 0.09 }, { at: [0, 0.6, 0.385], x: 0.055, z: 0.055 }, { at: [0, 0.6, 0.35], x: 0, z: 0 }] });
};

const hat = (sculpt: Sculpt): void => {
  const [x, y, z] = HAT;
  sculpt.loft({
    sides: 9,
    bone: 'hat',
    color: ({ v }) => new Color(v > 0.45 && v < 0.65 ? CLOTH : TONES.brass),
    stations: [{ at: [x, y - 0.02, z], x: 0, z: 0 }, { at: [x, y - 0.02, z], x: 0.32, z: 0.32 }, { at: [x, y + 0.02, z], x: 0.31, z: 0.31 }, { at: [x, y + 0.03, z], x: 0.18, z: 0.18 }, { at: [x, y + 0.1, z], x: 0.175, z: 0.175 }, { at: [x, y + 0.2, z], x: 0.15, z: 0.15 }, { at: [x, y + 0.22, z], x: 0, z: 0 }],
  });
};

const umbrella = (sculpt: Sculpt): void => {
  const [x, y, z] = UMBRELLA;
  const ribs = 8;
  sculpt.loft({
    sides: ribs,
    bone: 'umbrella',
    color: ({ u, v }) => new Color(v > 0.9 ? TONES.white : Math.round(u * ribs) % 2 ? CLOTH : 0xf0766a),
    stations: [{ at: [x, y + 0.12, z], x: 0, z: 0 }, { at: [x, y + 0.2, z], x: 0.2, z: 0.2 }, { at: [x, y + 0.42, z], x: 0.37, z: 0.37 }, { at: [x, y + 0.44, z], x: 0.35, z: 0.35 }, { at: [x, y + 0.22, z], x: 0.17, z: 0.17 }, { at: [x, y + 0.16, z], x: 0, z: 0 }],
  });
  const cane: Point[] = [[x, y + 0.5, z], [x, y - 0.3, z], [x + 0.03, y - 0.38, z], [x + 0.1, y - 0.38, z], [x + 0.12, y - 0.3, z]];
  sculpt.loft({ sides: 4, bone: 'umbrella', front: [0, 0, 1], color: CANE, stations: cane.map((at) => ({ at, x: 0.022, z: 0.022 })) });
};

const papers = (sculpt: Sculpt): void => {
  for (let index = 0; index < 6; index++) {
    const turn = (index / 6) * TAU;
    const x = (index / 5 - 0.5) * 1.9;
    const radius = 0.46 + (index % 2) * 0.06;
    sculpt.box([x, MIDDLE + Math.sin(turn) * radius, Math.cos(turn) * radius], [0.2, 0.02, 0.26], { bone: 'papers', color: index % 3 ? TONES.white : TONES.paleGold, glow: 0.12, shade: 0.3 });
  }
};

export function sculptRefacho(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.moved('calm', shrunk([0, MIDDLE, 0], 0.35), (piece) => {
    for (const [phase, reach] of [[0.4, 0.5], [2.5, 0.42], [4.6, 0.54]]) ribbon(piece, phase, reach);
    face(piece);
    papers(piece);
  });
  sculpt.moved('calm', shrunk(HAT, 0.5), hat);
  sculpt.moved('calm', shrunk(UMBRELLA, 0.5), umbrella);
  return sculpt;
}
