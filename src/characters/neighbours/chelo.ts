import { Color, Vector3 } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap } from '../hair';
import { SIDES } from '../limbs';
import { MORPHS } from '../morphs';
import { printed } from '../prints';
import { type BoneSpec, HEAD, type Point } from '../rig';
import { type Detail, Sculpt, type Station } from '../Sculpt';
import { TONES } from '../tones';

const TURQUOISE = new Color(0x1fa6a0);
const DEEP = new Color(0x147a80);
const CREAM = new Color(TONES.cream);
const PINK = 0xff6fa3;

export const CHELO_MORPHS = [...MORPHS, 'call'] as const;
const DRIVER: Point = [0.26, 1.04, 0.58];
const AXLES = [0.62, -0.66] as const;
const WHEEL = 0.24;

export const VAN_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'body', parent: 'root', at: [0, 0.3, 0] },
  { name: 'head', parent: 'body', at: [DRIVER[0], 0.84, 0.5] },
  { name: 'arm', parent: 'body', at: [0.73, 0.98, 0.28] },
  { name: 'horn', parent: 'body', at: [0, 1.6, 0.05] },
  { name: 'fish', parent: 'body', at: [0, 1.68, -0.5] },
  { name: 'wheelsFront', parent: 'root', at: [0, WHEEL, AXLES[0]] },
  { name: 'wheelsBack', parent: 'root', at: [0, WHEEL, AXLES[1]] },
];

const FACE: FaceSpec = {
  skin: 0xf3b48e,
  blush: 0xe85a5a,
  jaw: 1.08,
  chin: 0.03,
  eye: { x: 0.35, y: 0.03, width: 0.23, height: 0.26, iris: 0x4a7a3a, lid: 0.66, lash: 1.3 },
  brow: { color: 0x5a3020, y: 0.41, length: 0.4, thickness: 0.026, arch: 0.1, tilt: -0.03 },
  nose: { width: 0.04, height: 0.036, depth: 0.046, y: -0.17 },
  smile: { width: 0.3, curve: 0.1, skew: 0.04, y: -0.46, color: 0xc4263c },
};

const driver = (sculpt: Sculpt): void => {
  const piece = new Sculpt(sculpt.detail);
  new FaceSculptor(piece, FACE).head().nose(0xee8f7a).mouths('even');
  hairCap(piece, { color: 0x6a3a24, streak: 0x9a5c38, lift: 0.024, columns: 12, rows: 1, line: (around) => (Math.abs(around) > 1.1 ? -0.4 : 0.8) });
  piece.loft({ sides: 12, bone: 'head', front: [0, 0.3, 1], color: PINK, stations: [{ at: [0, 1.25, 0], x: 0.325, z: 0.3 }, { at: [0, 1.31, -0.01], x: 0.328, z: 0.302 }, { at: [0, 1.4, -0.03], x: 0.25, z: 0.235 }, { at: [0, 1.44, -0.04], x: 0, z: 0 }] });
  const brim = (above: boolean) => (u: number, v: number): Vector3 => {
    const around = (above ? u * 2 - 1 : 1 - u * 2) * 1.05;
    const edge = onHead(around, 0.42, 0.04 + v * 0.2 * Math.cos(around * 1.2));
    return new Vector3(edge.x, 1.27 - v * 0.03 + (above ? 0.012 : 0), edge.z);
  };
  for (const above of [true, false]) piece.grid({ columns: 8, rows: 1, bone: 'head', color: above ? 0xff8ab8 : 0xc4457a, at: brim(above) });
  sculpt.merge(piece.scaled(0.82, [HEAD.x, HEAD.y, HEAD.z], [DRIVER[0], DRIVER[1], DRIVER[2]]));
  sculpt.loft({ sides: 6, bone: 'arm', front: [0, 1, 0], color: ({ v }) => new Color(v > 0.6 ? FACE.skin : TONES.gold), stations: [{ at: [0.62, 0.95, 0.26], x: 0.065, z: 0.065 }, { at: [0.8, 0.99, 0.29], x: 0.06, z: 0.06 }, { at: [0.88, 1.1, 0.32], x: 0.046, z: 0.046 }, { at: [0.9, 1.2, 0.33], x: 0.04, z: 0.04 }, { at: [0.9, 1.21, 0.33], x: 0, z: 0 }] });
  sculpt.blob([0.9, 1.24, 0.335], [0.05, 0.065, 0.055], 6, 3, { bone: 'arm', color: FACE.skin });
};

const shell = (sculpt: Sculpt): void => {
  const ribs: readonly (readonly [z: number, low: number, high: number, wide: number])[] = [[-1.08, 0.7, 0.9, 0], [-1.08, 0.34, 1.36, 0.62], [-1.0, 0.26, 1.5, 0.72], [-0.3, 0.24, 1.55, 0.75], [0.36, 0.24, 1.5, 0.74], [0.46, 0.24, 1.42, 0.72], [0.78, 0.24, 0.84, 0.71], [1.0, 0.26, 0.76, 0.66], [1.06, 0.34, 0.68, 0.54], [1.06, 0.5, 0.54, 0]];
  const rounded = (value: number): number => Math.sign(value) * Math.abs(value) ** 0.4;
  sculpt.grid({
    columns: 16,
    rows: ribs.length - 1,
    relief: 'knots',
    bone: 'body',
    color: ({ y, z }) => {
      if (y < 0.36) return DEEP.clone();
      return y > 1.36 && z < 0.4 ? CREAM.clone() : TURQUOISE.clone();
    },
    at: (u, v) => {
      const [z, low, high, wide] = ribs[Math.round(v * (ribs.length - 1))];
      const turn = -u * Math.PI * 2;
      return new Vector3(rounded(Math.cos(turn)) * wide, (low + high) / 2 + (rounded(Math.sin(turn)) * (high - low)) / 2, z);
    },
  });
  const windscreen = (u: number, v: number): Vector3 => new Vector3(0.58 - u * 1.16, 0.88 + v * 0.46, 0.785 - v * 0.28);
  sculpt.grid({ columns: 6, rows: 2, bone: 'body', color: ({ u, v }) => new Color(0x1f3a5c).lerp(new Color(0x7fc8e0), Math.abs(u - v * 0.4 - 0.05) < 0.1 ? 0.7 : 0.1), at: windscreen });
  for (const flank of SIDES) {
    const wall = (u: number, v: number, low: number, tall: number, from: number, long: number): Vector3 => new Vector3(flank * 0.765, low + v * tall, flank < 0 ? from + long - u * long : from + u * long);
    sculpt.grid({ columns: 3, rows: 1, bone: 'body', color: 0xffffff, print: (u, v) => printed('sign')(v, u), at: (u, v) => wall(u, v, 0.9, 0.5, -0.88, 0.92) });
    sculpt.grid({ columns: 1, rows: 1, bone: 'body', color: 0x24406a, at: (u, v) => wall(u, v, 0.92, 0.4, 0.14, 0.28) });
    const stripes = 6;
    const awning = (above: boolean) => (u: number, v: number): Vector3 => {
      const along = above === flank > 0 ? 1 - u : u;
      return new Vector3(flank * (0.76 + v * 0.17), 1.48 - v * 0.1 - (above ? 0 : 0.01), -0.9 + along * 0.96);
    };
    for (const above of [true, false]) sculpt.grid({ columns: stripes, rows: 1, relief: 'flat', bone: 'body', color: ({ u }) => new Color(Math.round(u * stripes) % 2 ? TONES.white : PINK), at: awning(above) });
    sculpt.blob([flank * 0.46, 0.6, 1.04], [0.11, 0.11, 0.06], 7, 2, { bone: 'body', color: 0xfff0b0, glow: 0.3 });
    sculpt.hidden('call', [flank * 0.46, 0.6, 0.98], (piece) => piece.blob([flank * 0.46, 0.6, 1.07], [0.15, 0.15, 0.06], 7, 3, { bone: 'body', color: 0xffe060, glow: 0.9 }));
  }
  sculpt.loft({ sides: 5, bone: 'body', front: [0, 0, 1], color: ({ u }) => new Color(PINK).lerp(new Color(0xffb0cc), Math.round(u * 5) % 2 ? 0.5 : 0), stations: [[-0.76, 0.98, 0], [-0.74, 1.02, 0.09], [-0.4, 1.1, 0.11], [0, 1.12, 0.11], [0.4, 1.1, 0.11], [0.74, 1.02, 0.09], [0.76, 0.98, 0]].map(([x, z, size]) => ({ at: [x, 0.3, z] as const, x: size, z: size })) });
  sculpt.box([0, 0.47, 1.07], [0.34, 0.1, 0.03], { bone: 'body', color: TONES.white });
  sculpt.blob([-0.03, 0.47, 1.09], [0.06, 0.028, 0.01], 6, 2, { bone: 'body', color: 0x1b5f6b });
};

const wheels = (sculpt: Sculpt): void => {
  AXLES.forEach((z, index) => {
    for (const side of SIDES) {
      const out = (x: number, size: number): Station => ({ at: [side * x, WHEEL, z], x: size, z: size });
      const rings = [out(0.5, 0), out(0.5, WHEEL), out(0.71, WHEEL), out(0.725, WHEEL * 0.72), out(0.735, WHEEL * 0.6), out(0.75, 0)];
      sculpt.loft({ sides: 10, bone: index ? 'wheelsBack' : 'wheelsFront', front: [0, 1, 0], color: ({ u, v }) => new Color(v > 0.7 ? (Math.round(u * 10) % 5 ? TONES.cream : 0xff6fa3) : 0x33304a), stations: rings });
    }
  });
};

const rooftop = (sculpt: Sculpt): void => {
  sculpt.loft({ sides: 10, bone: 'horn', front: [0, 1, 0], color: ({ v }) => new Color(v > 0.9 ? TONES.gold : 0xf4f0ff), stations: [{ at: [0, 1.72, -0.14], x: 0.045, z: 0.045 }, { at: [0, 1.72, 0.06], x: 0.065, z: 0.065 }, { at: [0, 1.73, 0.26], x: 0.17, z: 0.17 }, { at: [0, 1.73, 0.28], x: 0.18, z: 0.18 }] });
  sculpt.blob([0, 1.73, 0.268], [0.158, 0.158, 0.014], 9, 2, { bone: 'horn', color: 0x9a2f3c, shade: 0.2 });
  sculpt.box([0, 1.6, 0.02], [0.08, 0.16, 0.08], { bone: 'horn', color: 0x6a6480 });
  [0.36, 0.5].forEach((far, index) => {
    sculpt.hidden('call', [0, 1.73, 0.2], (piece) => piece.loft({ sides: 4, bone: 'horn', front: [0, 1, 0.01], color: TONES.paleGold, glow: 0.7, stations: Array.from({ length: 7 }, (_, step) => {
      const turn = -1 + step / 3;
      const reach = 0.17 + index * 0.09;
      return { at: [Math.sin(turn) * reach, 1.75, far + 0.02 + Math.cos(turn) * reach * 0.6] as const, x: step % 6 ? 0.024 : 0, z: step % 6 ? 0.024 : 0 };
    }) }));
  });
  const scales = new Color(0x7fb8e8);
  sculpt.loft({
    sides: 7,
    bone: 'fish',
    front: [0, 1, 0],
    color: ({ u, v }) => (u > 0.55 && u < 0.95 ? new Color(0xf4fbff) : scales.clone().lerp(new Color(0x3f6fb8), v > 0.7 ? 0.8 : (Math.round(u * 7 + v * 7) % 2) * 0.4)),
    stations: [{ at: [0, 1.76, 0.02], x: 0, z: 0 }, { at: [0, 1.77, -0.06], x: 0.1, z: 0.1 }, { at: [0, 1.79, -0.3], x: 0.15, z: 0.17 }, { at: [0, 1.77, -0.58], x: 0.09, z: 0.1 }, { at: [0, 1.76, -0.74], x: 0.035, z: 0.05 }, { at: [0, 1.79, -0.95], x: 0.035, z: 0.2 }, { at: [0, 1.79, -0.93], x: 0, z: 0 }],
  });
  sculpt.box([0, 1.6, -0.34], [0.14, 0.12, 0.3], { bone: 'body', color: 0x6a6480 });
  for (const side of SIDES) {
    sculpt.blob([side * 0.105, 1.83, -0.12], [0.03, 0.045, 0.045], 6, 4, { bone: 'fish', color: TONES.white });
    sculpt.blob([side * 0.125, 1.83, -0.11], [0.018, 0.026, 0.026], 5, 2, { bone: 'fish', color: 0x140a1c });
    sculpt.blob([side * 0.46, 0.98, -1.09], [0.09, 0.06, 0.05], 6, 3, { bone: 'body', color: 0xff5a4a, glow: 0.3 });
  }
};

export function sculptChelo(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  shell(sculpt);
  wheels(sculpt);
  rooftop(sculpt);
  driver(sculpt);
  return sculpt;
}
