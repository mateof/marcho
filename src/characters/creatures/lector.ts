import { Color } from 'three';
import type { BoneSpec } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';
import { TONES } from '../tones';

export const LECTOR_SPAN = 2.4;
export const LECTOR_BEAMS = { low: 0.36, high: 0.94 } as const;
export const LECTOR_MORPHS = ['blink', 'dots', 'low', 'high'] as const;

export const LECTOR_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, 0.58, 0] },
];

const LENS = 0.29;
const GLASS = LECTOR_SPAN - 0.22;
const DOTS = 7;
const RED = 0xff2f4a;
const BLUE = new Color(0x3f8fc4);
const PALE = new Color(0x8fd0ee);

const crate = (sculpt: Sculpt, y: number, z: number, wide: number): void => {
  sculpt.box([0, y + 0.02, z], [wide, 0.04, 0.4], { bone: 'root', color: BLUE.getHex() });
  for (const side of [-1, 1]) {
    for (const [row, tall] of [[0.085, 0.07], [0.195, 0.09]] as const) {
      sculpt.box([0, y + row, z + side * 0.185], [wide, tall, 0.03], { bone: 'root', color: row > 0.1 ? PALE.getHex() : BLUE.getHex() });
      sculpt.box([side * (wide / 2 - 0.015), y + row, z], [0.03, tall, 0.34], { bone: 'root', color: row > 0.1 ? PALE.getHex() : BLUE.getHex() });
    }
  }
  sculpt.blob([0, y + 0.18, z], [wide * 0.46, 0.07, 0.165], 8, 2, { bone: 'root', color: ({ u }) => new Color(Math.round(u * 8) % 2 ? 0xf4fbff : 0xcfe6f4) });
};

const tail = (sculpt: Sculpt, x: number, y: number, z: number, lean: number): void => {
  sculpt.loft({ sides: 5, bone: 'root', color: ({ v }) => new Color(v > 0.6 ? 0x3f6fb8 : 0x9ac4ea), front: [0, 0, 1], stations: [{ at: [x, y, z], x: 0.06, z: 0.04 }, { at: [x + lean * 0.05, y + 0.12, z], x: 0.028, z: 0.022 }, { at: [x + lean * 0.09, y + 0.22, z], x: 0.1, z: 0.014 }, { at: [x + lean * 0.1, y + 0.225, z], x: 0, z: 0 }] });
};

const beam = (sculpt: Sculpt, morph: 'low' | 'high', y: number): void => {
  sculpt.hidden(morph, [0, y, LENS], (piece) => {
    piece.box([0, y, (LENS + GLASS) / 2], [0.09, 0.05, GLASS - LENS], { bone: 'root', color: RED, glow: 1, shade: 0 });
    piece.box([0, y, (LENS + GLASS) / 2], [0.03, 0.075, GLASS - LENS], { bone: 'root', color: 0xffe0e0, glow: 1, shade: 0 });
  });
};

export function sculptLector(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  crate(sculpt, 0, 0, 0.62);
  crate(sculpt, 0.27, 0, 0.56);
  crate(sculpt, 0, LECTOR_SPAN, 0.62);
  tail(sculpt, 0.17, 0.45, 0.06, 1);
  tail(sculpt, -0.18, 0.45, -0.06, -1);
  tail(sculpt, 0.17, 0.18, LECTOR_SPAN + 0.04, 1);
  sculpt.loft({ sides: 8, bone: 'root', color: 0x33304a, stations: [{ at: [0, 0.44, 0], x: 0.1, z: 0.1 }, { at: [0, 0.62, 0], x: 0.055, z: 0.055 }] });
  sculpt.loft({ sides: 10, bone: 'head', front: [0, 1, 0], color: ({ v }) => new Color(v > 0.72 ? 0x33304a : TONES.gold), stations: [{ at: [0, 0.92, -0.26], x: 0, z: 0 }, { at: [0, 0.92, -0.25], x: 0.15, z: 0.13 }, { at: [0, 0.94, 0.02], x: 0.19, z: 0.17 }, { at: [0, LECTOR_BEAMS.high, 0.18], x: 0.17, z: 0.13 }, { at: [0, LECTOR_BEAMS.high, 0.26], x: 0.18, z: 0.12 }, { at: [0, LECTOR_BEAMS.high, 0.265], x: 0, z: 0 }] });
  sculpt.loft({ sides: 6, bone: 'head', color: 0xd98a1a, stations: [{ at: [0, 0.58, 0], x: 0.07, z: 0.07 }, { at: [0, 0.82, -0.02], x: 0.08, z: 0.09 }] });
  for (const side of [-1, 1]) {
    beadEye(sculpt, { bone: 'head', at: [side * 0.085, 1.1, 0.08], size: 0.075, lid: 0xd98a1a, iris: 0xc4263c, tilt: 0.3, rest: 0.5 });
    sculpt.box([side * 0.17, 0.36, LENS - 0.075], [0.05, 0.09, 0.05], { bone: 'root', color: 0x33304a });
  }
  sculpt.blob([0, LECTOR_BEAMS.low, LENS - 0.07], [0.12, 0.05, 0.05], 8, 2, { bone: 'root', color: 0x7d1a30, glow: 0.3 });
  sculpt.blob([0, LECTOR_BEAMS.high, 0.265], [0.11, 0.05, 0.02], 8, 2, { bone: 'head', color: 0x7d1a30, glow: 0.3 });
  sculpt.box([0, 0.56, LECTOR_SPAN - 0.12], [0.1, 1.06, 0.06], { bone: 'root', color: 0x33304a });
  for (const y of [LECTOR_BEAMS.low, LECTOR_BEAMS.high]) sculpt.box([0, y, LECTOR_SPAN - 0.17], [0.24, 0.12, 0.05], { bone: 'root', color: 0xe8f0ff, glow: 0.2 });
  for (let dot = 0; dot < DOTS; dot++) {
    const z = LENS + 0.12 + (dot / (DOTS - 1)) * (GLASS - LENS - 0.24);
    sculpt.hidden('dots', [0, LECTOR_BEAMS.low, z], (piece) => piece.blob([0, LECTOR_BEAMS.low, z], [0.055, 0.055, 0.055], 5, 3, { bone: 'root', color: RED, glow: 1, shade: 0 }));
  }
  beam(sculpt, 'low', LECTOR_BEAMS.low);
  beam(sculpt, 'high', LECTOR_BEAMS.high);
  return sculpt;
}
