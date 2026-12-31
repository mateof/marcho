import { Color, Vector3 } from 'three';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';

const CREAM = new Color(0xffe6b8);
const TAN = new Color(0xc97f4a);

export const BERBERECHO_MORPHS = ['blink', 'squirt'] as const;

export const BERBERECHO_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'lid', parent: 'root', at: [0, 0.09, -0.2] },
];

const RIBS = 12;
const heart = (turn: number): number => 0.25 * (1 - 0.16 * Math.exp(-(((turn + Math.PI / 2) / 0.42) ** 2)));

const valve = (sculpt: Sculpt, bone: string, up: number): void => {
  const dome = (inside: boolean) => (u: number, v: number): Vector3 => {
    const turn = (up > 0 === inside ? 1 - u : u) * Math.PI * 2 - Math.PI;
    const far = Math.cos(v * Math.PI * 0.5);
    const ridge = 1 + (Math.round(u * RIBS) % 2) * 0.09 * far;
    const reach = heart(turn) * far * ridge;
    return new Vector3(Math.cos(turn) * reach * 1.08, 0.1 + up * (inside ? v * 0.02 : Math.sin(v * Math.PI * 0.5) * 0.19), Math.sin(turn) * reach);
  };
  sculpt.grid({ columns: RIBS, rows: 3, bone, color: ({ u, v }) => CREAM.clone().lerp(TAN, (Math.round(u * RIBS) % 2 ? 0 : 0.75) + (Math.abs(v - 0.34) < 0.1 ? 0.2 : 0)), at: dome(false) });
  sculpt.grid({ columns: RIBS, rows: 1, bone, glow: 0.2, shade: 0.4, color: ({ v }) => new Color(v > 0.5 ? 0xff9a8a : 0xfff2e0), at: dome(true) });
};

export function sculptBerberecho(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  valve(sculpt, 'root', -1);
  valve(sculpt, 'lid', 1);
  sculpt.blob([0, 0.11, 0.02], [0.16, 0.05, 0.13], 7, 3, { bone: 'root', color: 0xff8a5a });
  for (const side of [-1, 1]) beadEye(sculpt, { bone: 'root', at: [side * 0.07, 0.145, 0.12], size: 0.05, lid: 0xff8a5a, turn: side * 0.1, tilt: 0.35, rest: 0.9 });
  for (const side of [-1, 1]) sculpt.hidden('squirt', [side * 0.05, 0.1, 0], (piece) => piece.loft({ sides: 4, bone: 'root', front: [0, 0, 1], glow: 0.3, color: ({ v }) => new Color(0x5fc0e0).lerp(new Color(0xf4fdff), v), stations: [{ at: [side * 0.04, 0.12, 0.05], x: 0.016, z: 0.016 }, { at: [side * 0.09, 0.42, 0.08], x: 0.026, z: 0.026 }, { at: [side * 0.19, 0.55, 0.1], x: 0.036, z: 0.036 }, { at: [side * 0.27, 0.46, 0.12], x: 0, z: 0 }] }));
  return sculpt;
}
