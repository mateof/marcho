import { Color } from 'three';
import { FaceSculptor, type FaceSpec } from '../face';
import { hairCap } from '../hair';
import { dressedArm, FRONT, patch, SIDES, torso } from '../limbs';
import type { Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

const HAIR = 0x8a8494;
const STREAK = 0xb8b0c4;
const WHITE = TONES.white;

const FACE: FaceSpec = {
  skin: 0xf6bc98,
  blush: 0xf06a5a,
  jaw: 1.16,
  chin: 0,
  eye: { x: 0.34, y: 0.04, width: 0.215, height: 0.24, iris: 0x7a4a2a, lid: 0.7, lash: 1 },
  brow: { color: 0x6a6276, y: 0.41, length: 0.4, thickness: 0.026, arch: 0.08, tilt: -0.05 },
  nose: { width: 0.046, height: 0.04, depth: 0.05, y: -0.16 },
  smile: { width: 0.29, curve: 0.09, skew: 0.03, y: -0.47, color: 0xb0304a },
};

export const PEEL_REACH = 2.1;
export const PEEL_HEIGHT = 0.42;
const FRONT_FACE = 0.36;

const hat = (sculpt: Sculpt): void => {
  const pleats = 14;
  sculpt.loft({
    sides: pleats,
    bone: 'head',
    front: [0, 0.2, 1],
    color: ({ u, v }) => new Color(WHITE).lerp(new Color(0xc9bfe0), (v < 0.3 ? 0.15 : 0) + (Math.round(u * pleats) % 2) * (v > 0.3 ? 0.4 : 0.1)),
    stations: [
      { at: [0, 1.27, 0], x: 0.3, z: 0.285 },
      { at: [0, 1.44, -0.03], x: 0.285, z: 0.27 },
      { at: [0, 1.47, -0.035], x: 0.36, z: 0.34 },
      { at: [0.01, 1.66, -0.06], x: 0.4, z: 0.38 },
      { at: [0.02, 1.76, -0.075], x: 0.28, z: 0.27 },
      { at: [0.02, 1.775, -0.08], x: 0, z: 0 },
    ],
  });
};

const oven = (sculpt: Sculpt): void => {
  const brick = new Color(0xb8584a);
  const joint = new Color(0x8f3f42);
  for (let row = 0; row < 3; row++) sculpt.box([0, 0.1 + row * 0.19, FRONT_FACE - 0.13], [1.1 - row * 0.012, 0.185, 0.24], { bone: 'stand', color: row % 2 ? brick.getHex() : joint.getHex() });
  sculpt.box([0, 0.605, FRONT_FACE - 0.1], [1.2, 0.05, 0.34], { bone: 'stand', color: 0xe9c79a });
  const mouth = (size: number, depth: number, color: number, glow: number): void => {
    sculpt.loft({ sides: 12, bone: 'stand', front: [0, 1, 0], glow, shade: 0, color, stations: [{ at: [0, 0.36, FRONT_FACE - 0.03], x: size, z: size * 0.62 }, { at: [0, 0.36, FRONT_FACE + depth], x: size, z: size * 0.62 }, { at: [0, 0.36, FRONT_FACE + depth], x: 0, z: 0 }] });
  };
  mouth(0.3, 0.012, 0xe9c79a, 0);
  mouth(0.25, 0.018, 0x3a1826, 0);
  mouth(0.16, 0.022, 0xff8a3a, 0.8);
  for (const side of SIDES) {
    sculpt.box([side * 0.5, 0.79, FRONT_FACE - 0.16], [0.07, 0.36, 0.07], { bone: 'stand', color: TONES.wood });
    sculpt.blob([side * 0.4, 0.68, FRONT_FACE - 0.02], [0.1, 0.055, 0.075], 7, 4, { bone: 'stand', color: ({ v }) => new Color(0xc97f3a).lerp(new Color(0xf3c67a), v > 0.6 ? 0.6 : 0) });
  }
};

const peel = (sculpt: Sculpt): void => {
  const out = ([x, y, z]: Point): Point => [x, y, z + PEEL_REACH];
  sculpt.moved('prop', ([x, y, z]) => (z < FRONT_FACE - 0.12 ? [x, y, FRONT_FACE - 0.14] : out([x, y, z])), (piece) => {
    piece.loft({ sides: 5, bone: 'stand', front: [0, 1, 0], color: 0xc98a4a, stations: [{ at: [0, PEEL_HEIGHT, FRONT_FACE - 0.14], x: 0.028, z: 0.024 }, { at: [0, PEEL_HEIGHT, FRONT_FACE - 0.1], x: 0.028, z: 0.024 }] });
  });
  sculpt.moved('prop', out, (piece) => {
    piece.loft({
      sides: 8,
      bone: 'stand',
      front: [0, 1, 0],
      color: ({ v }) => new Color(v > 0.9 ? 0x6a3f2a : 0xe0b070),
      stations: [{ at: [0, PEEL_HEIGHT, FRONT_FACE - 0.28], x: 0.03, z: 0.02 }, { at: [0, PEEL_HEIGHT, FRONT_FACE - 0.2], x: 0.17, z: 0.016 }, { at: [0, PEEL_HEIGHT, FRONT_FACE - 0.02], x: 0.21, z: 0.016 }, { at: [0, PEEL_HEIGHT, FRONT_FACE + 0.08], x: 0.15, z: 0.012 }, { at: [0, PEEL_HEIGHT, FRONT_FACE + 0.1], x: 0, z: 0 }],
    });
    piece.blob([0, PEEL_HEIGHT + 0.065, FRONT_FACE - 0.08], [0.13, 0.085, 0.13], 9, 5, { bone: 'stand', glow: 0.12, color: ({ u, v }) => new Color(0xc9762f).lerp(new Color(0xffd98a), v > 0.75 || Math.round(u * 9) % 3 === 0 ? 0.7 : 0) });
  });
};

export function sculptRemedios(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose(0xf09a7c).mouths('even');
  hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.024, crown: 0.012, columns: 14, rows: 2, flare: () => 0, line: (around) => (Math.abs(around) > 1.15 ? -0.36 : 0.76 - Math.abs(around) * 0.1) });
  hat(sculpt);
  torso(sculpt, 0xe86a8a, { from: 1, lift: 0.014 });
  patch(sculpt, [FRONT - 0.14, FRONT + 0.14], [0.5, 0.77], 0.03, 4, 3, { color: WHITE });
  sculpt.loft({ sides: 8, bone: 'chest', color: WHITE, stations: [{ at: [0, 0.815, 0.004], x: 0.14, z: 0.125 }, { at: [0, 0.862, 0.004], x: 0.1, z: 0.092 }] });
  for (const side of SIDES) {
    dressedArm(sculpt, side, { sleeve: [0.07, 0.092, 0.092, 0.072], cloth: 0xe86a8a, wrist: [0.054, 0.046, 0.04, 0.02], skin: FACE.skin });
  }
  oven(sculpt);
  peel(sculpt);
  return sculpt;
}
