import { Color, Vector3 } from 'three';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const FAROL_MORPHS = ['blink', 'light'] as const;

const NECK = 1.08;
const HEAD_MIDDLE = 1.4;
const CAP_AT: Point = [0, 1.64, 0];
const IRON = new Color(0x2f4858);
const EDGE = new Color(0x6d8f9c);
const GLASS = new Color(TONES.lamplight);
const NAVY = 0x27406e;
const BEAMS = 9;
const POOL = 1.22;

export const FAROL_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, NECK, 0] },
  { name: 'cap', parent: 'head', at: CAP_AT },
];

const post = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 8,
    bone: 'root',
    color: ({ u }) => IRON.clone().lerp(EDGE, Math.round(u * 8) % 2 ? 0.45 : 0),
    stations: [
      { at: [0, 0, 0], x: 0.34, z: 0.34 },
      { at: [0, 0.12, 0], x: 0.34, z: 0.34 },
      { at: [0, 0.2, 0], x: 0.22, z: 0.22 },
      { at: [0, 0.34, 0], x: 0.13, z: 0.13 },
      { at: [0, 0.62, 0], x: 0.085, z: 0.085 },
      { at: [0, 0.66, 0], x: 0.13, z: 0.13 },
      { at: [0, 0.71, 0], x: 0.085, z: 0.085 },
      { at: [0, NECK, 0], x: 0.08, z: 0.08 },
    ],
  });
  for (const side of SIDES) {
    const scroll: Point[] = [[side * 0.06, 0.78, 0], [side * 0.24, 0.84, 0], [side * 0.33, 0.96, 0], [side * 0.26, 1.03, 0], [side * 0.2, 0.96, 0]];
    sculpt.loft({ sides: 4, bone: 'root', front: [0, 0, 1], color: EDGE.getHex(), stations: scroll.map((at, index) => ({ at, x: 0.032 - index * 0.004, z: 0.032 - index * 0.004 })) });
  }
};

const head = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 8,
    bone: 'head',
    shade: 0.3,
    glow: 0.35,
    color: GLASS.getHex(),
    stations: [{ at: [0, NECK + 0.06, 0], x: 0.2, z: 0.2 }, { at: [0, HEAD_MIDDLE, 0], x: 0.34, z: 0.32 }, { at: [0, 1.62, 0], x: 0.33, z: 0.31 }],
  });
  sculpt.loft({ sides: 8, bone: 'head', color: IRON.getHex(), stations: [{ at: [0, NECK - 0.02, 0], x: 0, z: 0 }, { at: [0, NECK - 0.02, 0], x: 0.15, z: 0.15 }, { at: [0, NECK + 0.08, 0], x: 0.24, z: 0.24 }, { at: [0, NECK + 0.1, 0], x: 0, z: 0 }] });
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'head', at: [side * 0.15, 1.44, 0.24], size: 0.14, lid: 0x6d8f9c, iris: 0x2f9fb0, turn: side * 0.1, tilt: 0.3, rest: 0.6 });
    sculpt.loft({ sides: 5, bone: 'head', front: [0, 1, 0], color: TONES.white, shade: 0.5, stations: [{ at: [side * 0.01, 1.27, 0.33], x: 0, z: 0 }, { at: [side * 0.05, 1.27, 0.345], x: 0.055, z: 0.05 }, { at: [side * 0.16, 1.25, 0.32], x: 0.05, z: 0.042 }, { at: [side * 0.28, 1.31, 0.25], x: 0, z: 0 }] });
  }
  sculpt.blob([0, 1.33, 0.36], [0.06, 0.055, 0.06], 7, 4, { bone: 'head', color: 0xe8855a });
};

const cap = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 10,
    bone: 'cap',
    color: ({ v }) => new Color(v < 0.3 ? TONES.white : NAVY),
    stations: [{ at: [0, 1.6, 0], x: 0.37, z: 0.35 }, { at: [0, 1.69, 0], x: 0.37, z: 0.35 }, { at: [0, 1.7, 0], x: 0.36, z: 0.34 }, { at: [0, 1.82, -0.02], x: 0.45, z: 0.42 }, { at: [0, 1.88, -0.03], x: 0.34, z: 0.32 }, { at: [0, 1.9, -0.03], x: 0, z: 0 }],
  });
  sculpt.grid({
    columns: 6,
    rows: 2,
    bone: 'cap',
    color: 0x1f2f52,
    at: (u, v) => {
      const turn = (u - 0.5) * 2.1;
      const reach = 0.34 + v * 0.17 * Math.cos(turn * 0.75);
      return new Vector3(-Math.sin(turn) * reach, 1.62 - v * 0.05, Math.cos(turn) * reach);
    },
  });
  sculpt.blob([0, 1.74, 0.38], [0.055, 0.055, 0.02], 6, 3, { bone: 'cap', color: TONES.gold, glow: 0.2 });
};

const light = (sculpt: Sculpt): void => {
  sculpt.hidden('light', [0, 0.05, 0], (piece) => {
    piece.loft({
      sides: 20,
      bone: 'root',
      glow: 0.55,
      shade: 0,
      color: ({ v }) => GLASS.clone().lerp(new Color(0xfff6d8), v),
      stations: [{ at: [0, 0.05, 0], x: POOL, z: POOL }, { at: [0, 0.055, 0], x: POOL * 0.8, z: POOL * 0.8 }, { at: [0, 0.06, 0], x: 0, z: 0 }],
    });
  });
  for (let index = 0; index < BEAMS; index++) {
    const turn = ((index + 0.5) / BEAMS - 0.5) * TAU * 0.82;
    const [across, up] = [Math.sin(turn), Math.cos(turn)];
    const at = (reach: number): Point => [across * reach, HEAD_MIDDLE + 0.06 + up * reach, -0.06];
    sculpt.hidden('light', at(0.3), (piece) => piece.loft({ sides: 4, bone: 'head', front: [0, 0, 1], glow: 0.9, shade: 0, color: GLASS.getHex(), stations: [{ at: at(0.5), x: 0.07, z: 0.03 }, { at: at(index % 2 ? 0.78 : 0.92), x: 0, z: 0 }] }));
  }
};

export function sculptFarol(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  post(sculpt);
  head(sculpt);
  cap(sculpt);
  light(sculpt);
  return sculpt;
}
