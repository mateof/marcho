import { Color, Vector3 } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, loftSurface, Sculpt, type Station } from '../Sculpt';
import { beadEye } from './eyes';
import { TONES } from '../tones';

const SHELL = new Color(0xe8593c);
const LIGHT = new Color(0xffa06a);
const DARK = new Color(0x9a3040);
const WEED = new Color(0x4f9a4a);
const WEED_TIP = new Color(0xb0d85a);

export const CENTOLA_MORPHS = ['blink', 'stand', 'tremble'] as const;
export const CENTOLA_RISE = 1.6;
export const CENTOLA_REACH = 1.12;
const SEAT = 0.36;

export const CENTOLA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'ground', parent: null, at: [0, 0, 0] },
  { name: 'clawL', parent: 'root', at: [0.2, SEAT, 0.3] },
  { name: 'clawR', parent: 'root', at: [-0.2, SEAT, 0.3] },
  { name: 'wig', parent: 'root', at: [0, SEAT + 0.2, -0.05] },
];

const LEG_TURNS = [-0.95, -0.32, 0.3, 0.85] as const;

const leg = (sculpt: Sculpt, side: number, turn: number): void => {
  const out = [side * Math.cos(turn), Math.sin(turn)] as const;
  const across = [-out[1], out[0]] as const;
  const drawn = (path: readonly (readonly [reach: number, height: number])[], sway = 0): ReturnType<typeof loftSurface> => {
    const sizes = [0.062, 0.056, 0.05, 0.034, 0.03, 0];
    const stations: Station[] = path.map(([reach, height], index) => {
      const drift = sway * [0, 0.5, 1, 0.7, 0.3, 0][index];
      return { at: [out[0] * reach + across[0] * drift, height, out[1] * reach + across[1] * drift], x: sizes[index], z: sizes[index] };
    });
    return loftSurface(stations, [across[0], 0, across[1]], 0, sculpt.curved);
  };
  const seated = [[0.3, SEAT - 0.03], [0.52, 0.56], [0.76, 0.66], [0.98, 0.42], [1.09, 0.14], [CENTOLA_REACH, 0]] as const;
  const standing = [[0.3, SEAT - 0.03 + CENTOLA_RISE], [0.6, 2.12], [0.88, 2.0], [1.05, 1.2], [1.11, 0.45], [CENTOLA_REACH, 0]] as const;
  sculpt.grid({
    columns: 5,
    rows: 5,
    bone: 'ground',
    color: ({ u, v }) => (v > 0.85 ? DARK.clone() : SHELL.clone().lerp(LIGHT, Math.abs(v - 0.4) < 0.05 ? 0.9 : (Math.round(u * 5) % 2) * 0.25)),
    at: drawn(seated),
    morphs: { stand: drawn(standing), tremble: drawn(seated, 0.07) },
  });
};

const claw = (sculpt: Sculpt, side: number): void => {
  const bone = side > 0 ? 'clawL' : 'clawR';
  const path: Point[] = [[side * 0.18, SEAT, 0.3], [side * 0.3, SEAT + 0.02, 0.44], [side * 0.24, SEAT - 0.02, 0.56]];
  sculpt.loft({ sides: 5, bone, front: [0, 1, 0], color: SHELL.getHex(), stations: path.map((at, index) => ({ at, x: [0.045, 0.045, 0.034][index], z: [0.045, 0.045, 0.034][index] })) });
  sculpt.blob([side * 0.22, SEAT - 0.02, 0.6], [0.06, 0.05, 0.07], 6, 4, { bone, color: LIGHT.getHex() });
  for (const finger of [-1, 1]) sculpt.loft({ sides: 4, bone, front: [0, 1, 0], color: ({ v }) => LIGHT.clone().lerp(DARK, v), stations: [{ at: [side * 0.22 + finger * 0.03, SEAT - 0.02, 0.63], x: 0.03, z: 0.03 }, { at: [side * 0.22 + finger * 0.045, SEAT - 0.02, 0.7], x: 0.024, z: 0.024 }, { at: [side * 0.22 + finger * 0.01, SEAT - 0.02, 0.76], x: 0, z: 0 }] });
};

const spikes: readonly (readonly [turn: number, rise: number, tall: number])[] = [
  ...Array.from({ length: 9 }, (_, index) => [0.35 + (index / 8) * (Math.PI * 2 - 0.7), 0.12, 0.13] as const),
  [0.9, 0.62, 0.1], [2.2, 0.6, 0.11], [3.6, 0.6, 0.11], [5.0, 0.6, 0.1],
];

export function sculptCentola(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.moved('stand', ([x, y, z]) => [x, y + CENTOLA_RISE, z], (body) => {
    body.blob([0, SEAT, 0], [0.42, 0.21, 0.42], 14, 7, { bone: 'root', color: ({ u, v, y }) => (y < SEAT - 0.03 ? new Color(0xffd2b0) : SHELL.clone().lerp(DARK, (Math.round(u * 14 + v * 7) % 3 === 0 ? 0.35 : 0) + (v > 0.85 ? 0.2 : 0))) });
    for (const [turn, rise, tall] of spikes) {
      const direction = new Vector3(Math.sin(turn) * Math.cos(rise), Math.sin(rise), Math.cos(turn) * Math.cos(rise));
      const base = new Vector3(direction.x * 0.38, SEAT + direction.y * 0.19, direction.z * 0.38);
      const tip = base.clone().addScaledVector(direction, tall);
      body.loft({ sides: 4, bone: 'root', front: [0.3, 0.2, 1], color: ({ v }) => LIGHT.clone().lerp(new Color(TONES.cream), v), stations: [{ at: [base.x, base.y, base.z], x: 0.04, z: 0.04 }, { at: [tip.x, tip.y, tip.z], x: 0, z: 0 }] });
    }
    for (const side of [-1, 1]) {
      body.loft({ sides: 5, bone: 'root', front: [1, 0, 0], color: SHELL.getHex(), stations: [{ at: [side * 0.12, SEAT + 0.08, 0.33], x: 0.035, z: 0.035 }, { at: [side * 0.14, SEAT + 0.24, 0.41], x: 0.03, z: 0.03 }] });
      beadEye(body, { bone: 'root', at: [side * 0.14, SEAT + 0.29, 0.42], size: 0.092, lid: 0xc4452f, turn: side * 0.12, tilt: 0.25, iris: TONES.outline, rest: 0.55 });
      claw(body, side);
    }
    body.loft({ sides: 4, bone: 'root', front: [0, 0, 1], color: 0x6a1a30, stations: Array.from({ length: 5 }, (_, index) => {
      const across = index / 2 - 1;
      return { at: [across * 0.1, SEAT - 0.02 + across * across * 0.03, 0.418 - across * across * 0.012] as const, x: 0.011, z: 0.011 };
    }) });
    body.blob([0, SEAT + 0.19, -0.06], [0.24, 0.08, 0.22], 9, 3, { bone: 'wig', color: ({ u }) => WEED.clone().lerp(WEED_TIP, (Math.round(u * 9) % 2) * 0.6) });
    for (let index = 0; index < 8; index++) {
      const turn = 1.0 + (index / 7) * 4.3;
      const [x, z] = [Math.sin(turn), Math.cos(turn)];
      const long = 0.42 + (index % 3) * 0.05;
      body.loft({ sides: 3, bone: 'wig', front: [0, 1, 0], color: ({ v }) => WEED.clone().lerp(WEED_TIP, v), stations: [{ at: [x * 0.12, SEAT + 0.26, z * 0.12 - 0.04], x: 0.05, z: 0.02 }, { at: [x * 0.32, SEAT + 0.22, z * 0.32], x: 0.05, z: 0.02 }, { at: [x * long, SEAT + 0.02, z * long], x: 0, z: 0 }] });
    }
  });
  for (const side of [-1, 1]) for (const turn of LEG_TURNS) leg(sculpt, side, turn);
  return sculpt;
}
