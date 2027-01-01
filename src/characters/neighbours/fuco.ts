import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { arm, belt, FRONT, hand, leg, patch, SIDES, torso } from '../limbs';
import { MORPHS } from '../morphs';
import type { Point } from '../rig';
import { type Detail, Sculpt, type Surface } from '../Sculpt';
import { TONES } from '../tones';
import { strap } from '../wardrobe/bodies';

const RUBBER = new Color(0x1f2638);
const SHEEN = new Color(0x46567c);
const FINS = new Color(0xffd21f);
const FIN_RIBS = new Color(0xf09a14);
const ROPE = new Color(0xff8a1f);
const ROPE_LIGHT = new Color(0xffe0a0);

export const FUCO_MORPHS = [...MORPHS, 'taut', 'tremble'] as const;
export const FUCO_HANGS = 0.92;
export const ROPE_SPAN = 2.5;
export const ROPE_HEIGHT = 0.42;
const ROPE_START = 0.12;
const HOOK_HEIGHT = 2.72;

const FACE: FaceSpec = {
  skin: 0xe8a57c,
  blush: 0xe0604f,
  jaw: 1,
  chin: 0.05,
  ears: false,
  eye: { x: 0.33, y: 0.05, width: 0.215, height: 0.25, iris: 0x4a6fb0, lid: 0.8, lash: 0 },
  brow: { color: 0x4a3024, y: 0.4, length: 0.36, thickness: 0.026, arch: 0.07, tilt: 0.04 },
  nose: { width: 0.04, height: 0.038, depth: 0.05, y: -0.17 },
  smile: { width: 0.24, curve: 0.09, skew: 0.03, y: -0.5, color: 0x8a2f3a },
};

const hood = (sculpt: Sculpt): void => {
  const columns = 16;
  const edge = (around: number): number => {
    const side = Math.abs(around);
    return side < 0.8 ? 0.64 - side * side * 0.2 : 0.51 - Math.min(1, (side - 0.8) / 0.35) * 1.45;
  };
  sculpt.grid({
    columns,
    rows: 5,
    bone: 'head',
    color: ({ u, v }) => RUBBER.clone().lerp(SHEEN, v > 0.55 && Math.abs(u - 0.62) < 0.08 ? 0.9 : v < 0.25 ? 0.5 : 0.1),
    at: (u, v) => {
      const around = Math.PI - u * Math.PI * 2;
      const row = v * 5;
      const share = Math.max(0, row - 1) / 4;
      return onHead(around, edge(around) + (Math.PI / 2 - edge(around)) * share, -0.01 + Math.min(1, row) * 0.05);
    },
  });
};

const mask = (sculpt: Sculpt): void => {
  const ring = (reach: number, lift: number) => (turn: number): Vector3 => {
    const square = 0.72;
    const across = Math.sign(Math.cos(turn)) * Math.abs(Math.cos(turn)) ** square * (0.7 + reach);
    const up = 0.04 + Math.sign(Math.sin(turn)) * Math.abs(Math.sin(turn)) ** square * (0.4 + reach);
    return onHead(across, up, lift, FACE);
  };
  const rings = [ring(0, 0.01), ring(0.01, 0.07), ring(0.09, 0.07), ring(0.1, 0.015)];
  sculpt.grid({ columns: 14, rows: 3, relief: 'knots', bone: 'head', color: ({ v }) => new Color(v > 0.3 && v < 0.7 ? 0xff8a1f : 0xc45a10), at: (u, v) => rings[Math.round(v * 3)](u * Math.PI * 2) });
  sculpt.grid({
    columns: 14,
    rows: 1,
    bone: 'head',
    color: 0x24304a,
    at: (u, v) => onHead(u * Math.PI * 2, 0.02 + v * 0.13, 0.05),
  });
};

const snorkel = (sculpt: Sculpt): void => {
  const path: Point[] = [[0.12, 0.95, 0.36], [0.27, 0.9, 0.34], [0.4, 0.98, 0.18], [0.42, 1.2, 0.06], [0.42, 1.52, 0]];
  sculpt.loft({ sides: 5, bone: 'head', front: [0, 0, 1], color: ({ v }) => new Color(v > 0.7 ? 0xff5a3a : 0xffd21f), stations: path.map((at) => ({ at, x: 0.024, z: 0.024 })) });
};

const fin = (sculpt: Sculpt, side: number): void => {
  const bone = side > 0 ? 'shinL' : 'shinR';
  const x = side * 0.115;
  sculpt.loft({
    sides: 8,
    bone,
    front: [0, 1, 0],
    color: ({ u, v }) => FINS.clone().lerp(FIN_RIBS, v < 0.35 || Math.round(u * 8) % 2 ? 0.7 : 0),
    stations: [
      { at: [x, 0.05, -0.08], x: 0, z: 0 },
      { at: [x, 0.055, -0.07], x: 0.056, z: 0.048 },
      { at: [x, 0.05, 0.08], x: 0.07, z: 0.046 },
      { at: [x + side * 0.03, 0.03, 0.2], x: 0.098, z: 0.02 },
      { at: [x + side * 0.07, 0.005, 0.44], x: 0.145, z: 0.012 },
      { at: [x + side * 0.072, 0, 0.46], x: 0, z: 0 },
    ],
  });
};

const cord = (sag: number, sway: number): Surface => (u, v) => {
  const turn = u * Math.PI * 2;
  const dip = 4 * v * (1 - v);
  const wave = Math.sin(v * Math.PI * 5) * sway;
  return new Vector3(Math.cos(turn) * 0.022 + wave, ROPE_HEIGHT - dip * sag + Math.sin(turn) * 0.022 + wave * 0.6, ROPE_START + v * (ROPE_SPAN - ROPE_START));
};

const lines = (sculpt: Sculpt): void => {
  const twist = ({ v }: { v: number }): Color => ROPE.clone().lerp(ROPE_LIGHT, (Math.round(v * 16) % 2) * 0.8);
  sculpt.grid({ columns: 5, rows: 16, relief: 'flat', bone: 'stand', glow: 0.18, color: twist, at: cord(0.38, 0), morphs: { taut: cord(0, 0), tremble: cord(0.38, 0.05) } });
  sculpt.loft({ sides: 4, bone: 'stand', color: twist, stations: Array.from({ length: 5 }, (_, index) => ({ at: [0, FUCO_HANGS + 0.5 + index * ((HOOK_HEIGHT - FUCO_HANGS - 0.5) / 4), -0.24] as const, x: 0.018, z: 0.018 })) });
  sculpt.loft({ sides: 4, bone: 'stand', color: twist, stations: [{ at: [0, FUCO_HANGS + 0.5, -0.24], x: 0.018, z: 0.018 }, { at: [0, ROPE_HEIGHT, -0.24], x: 0.018, z: 0.018 }, { at: [0, ROPE_HEIGHT, ROPE_START], x: 0.018, z: 0.018 }] });
  sculpt.box([0, HOOK_HEIGHT, -0.3], [0.2, 0.12, 0.3], { bone: 'stand', color: TONES.wood });
  for (const z of [-0.24, ROPE_START]) sculpt.blob([0, ROPE_HEIGHT, z], [0.045, 0.06, 0.045], 6, 3, { bone: 'stand', color: 0x9a94b0 });
};

const anchor = (sculpt: Sculpt): void => {
  const z = ROPE_SPAN;
  sculpt.loft({ sides: 5, bone: 'stand', color: 0xb8763f, stations: [{ at: [0, ROPE_HEIGHT - 0.04, z - 0.03], x: 0.024, z: 0.024 }, { at: [0, ROPE_HEIGHT + 0.62, z - 0.16], x: 0.028, z: 0.028 }] });
  sculpt.loft({ sides: 4, turn: Math.PI / 4, bone: 'stand', front: [0, 1, 0], color: ({ v }) => new Color(v > 0.6 ? 0xeaf0ff : 0x8d96b8), stations: [{ at: [0, ROPE_HEIGHT - 0.02, z - 0.06], x: 0.05, z: 0.03 }, { at: [0, ROPE_HEIGHT, z + 0.05], x: 0.09, z: 0.018 }, { at: [0, ROPE_HEIGHT, z + 0.12], x: 0.1, z: 0.008 }] });
};

export function sculptFuco(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  new FaceSculptor(sculpt, FACE).head().nose().mouths('even');
  hood(sculpt);
  mask(sculpt);
  snorkel(sculpt);
  torso(sculpt, ({ y }) => RUBBER.clone().lerp(SHEEN, y > 0.72 ? 0.5 : 0.1), { lift: 0.004 });
  patch(sculpt, [FRONT - 0.03, FRONT + 0.03], [0.5, 0.82], 0.012, 1, 2, { color: 0xffd21f });
  belt(sculpt, [0.455, 0.52], 0.026, 0xffd21f);
  for (const side of SIDES) {
    strap(sculpt, [FRONT + side * 0.11, 0.5], [FRONT + side * 0.1, 0.83], 0.036, 0.018, 0xff8a1f, 3);
    arm(sculpt, side, [0.062, 0.076, 0.07, 0.06, 0.05, 0.02], ({ v }) => RUBBER.clone().lerp(SHEEN, v > 0.55 && v < 0.65 ? 1 : 0.15));
    hand(sculpt, side, FACE.skin, 'relaxed');
    leg(sculpt, side, [[0.44, 0.092], [0.28, 0.084], [0.08, 0.06]], RUBBER.clone().lerp(SHEEN, 0.15).getHex());
    fin(sculpt, side);
  }
  lines(sculpt);
  anchor(sculpt);
  return sculpt;
}
