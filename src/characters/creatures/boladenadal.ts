import { Color } from 'three';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';

export const BOLADENADAL_MORPHS = ['blink', 'calm'] as const;
export const BOLADENADAL_RADIUS = 1.06;
export const BOLADENADAL_TOP = 1.19;
export const BOLADENADAL_CALM = 0.42;

export const BOLADENADAL_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'ball', parent: 'root', at: [0, BOLADENADAL_RADIUS, 0] },
];

const RED = new Color(0xd02f45);
const SHINE = new Color(0xf2566a);
const SEAM = 0xb8862a;
const BLUSH = 0xff9aa0;

const onBall = (turn: number, rise: number, lift = 1): Point => {
  const reach = BOLADENADAL_RADIUS * lift;
  return [Math.sin(turn) * Math.cos(rise) * reach, BOLADENADAL_RADIUS + Math.sin(rise) * reach, Math.cos(turn) * Math.cos(rise) * reach];
};

const band = (sculpt: Sculpt, from: number, to: number, color: number): void => {
  const ring = (rise: number, lift: number) => ({ at: [0, BOLADENADAL_RADIUS + Math.sin(rise) * BOLADENADAL_RADIUS, 0] as Point, x: Math.cos(rise) * BOLADENADAL_RADIUS * lift, z: Math.cos(rise) * BOLADENADAL_RADIUS * lift });
  sculpt.loft({ sides: 16, bone: 'ball', color, glow: 0.1, shade: 0.4, stations: [ring(from, 0.99), ring(from, 1.025), ring(to, 1.025), ring(to, 0.99)] });
};

const glass = (sculpt: Sculpt): void => {
  sculpt.blob([0, BOLADENADAL_RADIUS, 0], [BOLADENADAL_RADIUS, BOLADENADAL_RADIUS, BOLADENADAL_RADIUS], 16, 10, { bone: 'ball', glow: 0.08, shade: 0.7, color: ({ u }) => RED.clone().lerp(SHINE, Math.round(u * 16) % 4 === 0 ? 0.7 : 0) });
  band(sculpt, -0.5, -0.26, TONES.gold);
  band(sculpt, -0.74, -0.64, TONES.white);
  band(sculpt, 0.72, 0.84, TONES.white);
  for (let index = 0; index < 9; index++) {
    const turn = ((index + 2.5) / 12) * TAU;
    sculpt.blob(onBall(turn, 0.24, 0.98), [0.13, 0.17, 0.13], 4, 2, { bone: 'ball', color: index % 2 ? TONES.white : TONES.gold, glow: 0.15, shade: 0.2 });
  }
};

const cap = (sculpt: Sculpt): void => {
  const top = BOLADENADAL_RADIUS * 2;
  sculpt.loft({
    sides: 10,
    bone: 'ball',
    color: ({ u }) => new Color(Math.round(u * 10) % 2 ? TONES.gold : SEAM),
    stations: [{ at: [0, top - 0.1, 0], x: 0.32, z: 0.32 }, { at: [0, top + 0.09, 0], x: 0.28, z: 0.28 }, { at: [0, top + 0.11, 0], x: 0, z: 0 }],
  });
  const loop: Point[] = Array.from({ length: 7 }, (_, index) => {
    const turn = (index / 6 - 0.5) * Math.PI * 1.1;
    return [Math.sin(turn) * 0.11, top + 0.05 + Math.cos(turn) * 0.08, 0];
  });
  sculpt.loft({ sides: 4, bone: 'ball', front: [0, 0, 1], color: TONES.gold, stations: loop.map((at) => ({ at, x: 0.03, z: 0.03 })) });
};

const face = (sculpt: Sculpt): void => {
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'ball', at: onBall(side * 0.34, 0.32, 0.84), size: 0.22, lid: 0xb02238, iris: 0x2f8f6a, turn: side * -0.15, tilt: 0.2, rest: 0.8 });
    sculpt.blob(onBall(side * 0.66, 0.02), [0.13, 0.1, 0.09], 7, 3, { bone: 'ball', color: BLUSH, shade: 0.2 });
  }
  const mouth = onBall(0, -0.06);
  sculpt.loft({ sides: 9, bone: 'ball', front: [0, 1, 0], shade: 0.2, color: ({ v }) => new Color(v > 0.5 ? 0x4a1230 : TONES.white), stations: [{ at: [mouth[0], mouth[1], mouth[2] - 0.04], x: 0.17, z: 0.17 }, { at: [mouth[0], mouth[1], mouth[2] + 0.05], x: 0.15, z: 0.15 }, { at: [mouth[0], mouth[1], mouth[2] + 0.055], x: 0.11, z: 0.11 }, { at: [mouth[0], mouth[1], mouth[2] + 0.05], x: 0, z: 0 }] });
};

export function sculptBolaDeNadal(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  const small = ([x, y, z]: Point): Point => [x * BOLADENADAL_CALM, BOLADENADAL_RADIUS + (y - BOLADENADAL_RADIUS) * BOLADENADAL_CALM, z * BOLADENADAL_CALM];
  sculpt.moved('calm', small, (piece) => {
    glass(piece);
    cap(piece);
    face(piece);
  });
  return sculpt;
}
