import { Color } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';
import { TONES } from '../tones';

const GREEN = new Color(0x4f9a35);
const LEAF = new Color(0x9ad04f);

export const PEMENTOS_MORPHS = ['blink', 'hot', 'flame'] as const;

const PLACES: readonly (readonly [x: number, z: number, turn: number])[] = [[0, 0.02, 0], [0.3, 0.14, 0.5], [-0.3, 0.14, -0.5], [0.2, -0.27, 0.9], [-0.2, -0.27, -0.9]];
const GRILL = 0.36;

export const PEMENTOS_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  ...PLACES.map(([x, z], index) => ({ name: `pepper${index}`, parent: 'root', at: [x, GRILL, z] as Point })),
];

const pod = (sculpt: Sculpt, bone: string, [x, z]: readonly [number, number], size: number, skin: Color, light: Color): void => {
  const wave = [0, 1, 1.12, 0.92, 0.6, 0];
  sculpt.loft({ sides: 6, bone, color: ({ u, v }) => skin.clone().lerp(light, Math.round(u * 6) % 3 === 0 ? 0.6 : v * 0.2), stations: wave.map((share, index) => ({ at: [x + (index > 3 ? 0.02 : 0), GRILL + [0, 0.01, 0.12, 0.24, 0.33, 0.35][index] * size, z] as const, x: share * 0.092 * size, z: share * 0.085 * size })) });
};

export function sculptPementos(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.loft({ sides: 14, bone: 'root', color: ({ v }) => new Color(v < 0.4 ? 0x2a2438 : v < 0.7 ? 0x4a4460 : 0x6a6480), stations: [{ at: [0, 0.12, 0], x: 0.24, z: 0.24 }, { at: [0, 0.18, 0], x: 0.42, z: 0.42 }, { at: [0, 0.3, 0], x: 0.56, z: 0.56 }, { at: [0, 0.35, 0], x: 0.58, z: 0.58 }, { at: [0, 0.35, 0], x: 0.53, z: 0.53 }, { at: [0, 0.28, 0], x: 0.5, z: 0.5 }] });
  sculpt.loft({ sides: 12, bone: 'root', glow: 0.7, shade: 0, color: ({ u, v }) => new Color(Math.round(u * 12 + v * 2) % 2 ? 0xff5a2a : 0x8a2030), stations: [{ at: [0, 0.29, 0], x: 0.51, z: 0.51 }, { at: [0, 0.3, 0], x: 0.26, z: 0.26 }, { at: [0, 0.3, 0], x: 0, z: 0 }] });
  for (const x of [-0.34, -0.17, 0, 0.17, 0.34]) sculpt.box([x, 0.345, 0], [0.028, 0.02, 2 * Math.sqrt(0.54 ** 2 - x * x)], { bone: 'root', color: 0x9a94b0 });
  for (const turn of [0.5, 2.6, 4.7]) sculpt.loft({ sides: 4, bone: 'root', color: 0x3a3450, stations: [{ at: [Math.sin(turn) * 0.42, 0, Math.cos(turn) * 0.42], x: 0.03, z: 0.03 }, { at: [Math.sin(turn) * 0.3, 0.2, Math.cos(turn) * 0.3], x: 0.04, z: 0.04 }] });
  PLACES.forEach(([x, z, turn], index) => {
    const bone = `pepper${index}`;
    pod(sculpt, bone, [x, z], 1, GREEN, LEAF);
    sculpt.loft({ sides: 5, bone, front: [0, 0, 1], color: 0x6a8a35, stations: [{ at: [x + 0.02, GRILL + 0.33, z], x: 0.045, z: 0.045 }, { at: [x + 0.025, GRILL + 0.37, z], x: 0.02, z: 0.02 }, { at: [x + 0.06, GRILL + 0.43, z], x: 0.018, z: 0.018 }] });
    for (const side of [-1, 1]) beadEye(sculpt, { bone, at: [x + Math.cos(turn) * side * 0.042 + Math.sin(turn) * 0.088, GRILL + 0.2, z - Math.sin(turn) * side * 0.042 + Math.cos(turn) * 0.088], size: 0.038, lid: index ? 0x3f7f2f : 0x8a4a30, turn });
  });
  const [x, z] = PLACES[0];
  sculpt.hidden('hot', [x, GRILL + 0.15, z], (piece) => pod(piece, 'pepper0', [x, z], 1.2, new Color(0xf0342a), new Color(0xff8a5a)));
  sculpt.hidden('flame', [x, GRILL + 0.3, z], (piece) => {
    const tongue = (base: number, size: number, tall: number, tone: number, glow: number): void => {
      piece.loft({ sides: 6, bone: 'root', shade: 0, glow, color: ({ v }) => new Color(tone).lerp(new Color(0xff5a2a), v * 0.8), stations: [{ at: [x, base, z], x: size * 0.5, z: size * 0.5 }, { at: [x, base + tall * 0.25, z], x: size, z: size }, { at: [x + 0.03, base + tall * 0.6, z], x: size * 0.6, z: size * 0.6 }, { at: [x - 0.03, base + tall, z], x: 0, z: 0 }] });
    };
    tongue(GRILL + 0.42, 0.26, 1.05, 0xffb02e, 0.9);
    for (const side of [-1, 1]) piece.loft({ sides: 5, bone: 'root', shade: 0, glow: 0.8, color: ({ v }) => new Color(TONES.paleGold).lerp(new Color(0xff5a2a), v), stations: [{ at: [x + side * 0.1, GRILL + 0.38, z], x: 0.08, z: 0.08 }, { at: [x + side * 0.3, GRILL + 0.6, z], x: 0.13, z: 0.13 }, { at: [x + side * 0.36, GRILL + 0.98, z], x: 0, z: 0 }] });
  });
  return sculpt;
}
