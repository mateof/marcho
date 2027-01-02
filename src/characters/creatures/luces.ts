import { Color, Matrix4, Vector3 } from 'three';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { LECTOR_BEAMS, LECTOR_SPAN } from './lector';

export const LUCES_MORPHS = ['dots', 'low', 'high'] as const;

const NECK = 0.56;

export const LUCES_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, NECK, -0.04] },
];

const FROM = 0.28;
const TO = LECTOR_SPAN - 0.14;
const GROUND = 0.04;
const STAR = 1.26;
const BULBS = 7;
const CORD = 0x1f5a3c;
const WRAP = 0x2f9f6a;
const SHADE = new Color(0x237a52);
const COLOURS = [0xffc22e, 0xff5a4a, 0x6fe08a, 0x6fc8ff] as const;
const GLASS = 0xffcf3a;
const LIT = 0xffe62e;
const HIGH_ASIDE = 0.2;
const LEAN = new Matrix4().makeTranslation(-0.06, 0.62, 0.12).multiply(new Matrix4().makeRotationZ(-0.62));
const BULB = [[0.2, 0.17], [0.34, 0.32], [0.54, 0.41], [0.74, 0.38], [0.92, 0.22], [0.98, 0]] as const;

const gift = (sculpt: Sculpt, z: number, size: number): void => {
  sculpt.box([0, size / 2, z], [size, size, size], { bone: 'root', color: ({ v }) => (v > 0.5 ? new Color(WRAP) : SHADE.clone()) });
  sculpt.box([0, size - 0.03, z], [size + 0.05, 0.09, size + 0.05], { bone: 'root', color: WRAP });
  for (const [wide, deep] of [[0.1, size + 0.07], [size + 0.07, 0.1]]) sculpt.box([0, size / 2 + 0.01, z], [wide, size + 0.05, deep], { bone: 'root', color: TONES.gold, glow: 0.08 });
};

const bigBulb = (sculpt: Sculpt): void => {
  const glass = (piece: Sculpt, color: number, grown: number, glow: number): void => void piece.loft({ sides: 12, bone: 'head', place: LEAN, glow, shade: 0.35, color, stations: BULB.map(([y, wide]) => ({ at: [0, y + grown, 0], x: wide + grown, z: wide + grown })) });
  sculpt.loft({ sides: 10, bone: 'head', place: LEAN, color: ({ v }) => new Color(Math.round(v * 6) % 2 ? 0x6a7288 : 0xc3cbdc), stations: [-0.2, -0.12, -0.04, 0.04, 0.12, 0.2, 0.28].map((y, index) => ({ at: [0, y, 0], x: index % 2 ? 0.23 : 0.18, z: index % 2 ? 0.23 : 0.18 })) });
  glass(sculpt, GLASS, 0, 0.12);
  sculpt.hidden('dots', [0.24, 1.04, 0.12], (piece) => glass(piece, LIT, 0.012, 0.6));
  sculpt.blob([-0.2, 0.66, 0.31], [0.07, 0.13, 0.07], 6, 3, { bone: 'head', place: LEAN, color: TONES.white, glow: 0.8, shade: 0 });
};

const farPost = (sculpt: Sculpt): void => {
  const z = LECTOR_SPAN;
  gift(sculpt, z, 0.3);
  sculpt.loft({ sides: 6, bone: 'root', color: ({ v }) => new Color(Math.round(v * 7) % 2 ? TONES.white : 0xd02f45), stations: Array.from({ length: 8 }, (_, index) => ({ at: [0, 0.3 + index * 0.115, z] as Point, x: 0.05, z: 0.05 })) });
  const star: Point[] = Array.from({ length: 11 }, (_, index) => {
    const reach = index % 2 ? 0.1 : 0.23;
    const turn = (index / 10) * TAU;
    const [aside, up] = [Math.sin(turn) * reach * Math.SQRT1_2, Math.cos(turn) * reach];
    return [aside + up / 2, STAR + up * Math.SQRT1_2, z + aside - up / 2];
  });
  sculpt.grid({
    columns: 10,
    rows: 2,
    relief: 'flat',
    bone: 'root',
    color: TONES.gold,
    glow: 0.35,
    shade: 0.3,
    at: (u, v) => {
      return v === 0.5 ? new Vector3(...star[Math.round(u * 10)]) : new Vector3((0.5 - v) * 0.08, STAR + (v - 0.5) * 0.11, z + (v - 0.5) * 0.08);
    },
  });
};

const spotOf = (share: number): Point => [Math.sin(share * TAU * 1.5) * 0.17, GROUND, FROM + share * (TO - FROM)];

const garland = (sculpt: Sculpt): void => {
  const cuts = 14;
  const taut = ([x, y, z]: Point): Point => {
    const share = (z - FROM) / (TO - FROM);
    return [x - spotOf(share)[0], LECTOR_BEAMS.low + y - GROUND, z];
  };
  sculpt.moved('low', taut, (piece) => piece.loft({ sides: 4, bone: 'root', front: [0, 1, 0], color: CORD, stations: Array.from({ length: cuts + 1 }, (_, index) => ({ at: spotOf(index / cuts), x: 0.045, z: 0.045 })) }));
  for (let index = 0; index < BULBS; index++) {
    const share = (index + 0.5) / BULBS;
    const at = spotOf(share);
    const color = COLOURS[index % COLOURS.length];
    sculpt.moved('low', taut, (piece) => {
      piece.blob([at[0], at[1] + 0.02, at[2]], [0.1, 0.085, 0.1], 6, 3, { bone: 'root', color: new Color(color).multiplyScalar(0.6).getHex() });
      piece.hidden('dots', [at[0], at[1] + 0.02, at[2]], (lit) => lit.blob([at[0], at[1] + 0.02, at[2]], [0.14, 0.105, 0.135], 6, 3, { bone: 'root', color, glow: 1, shade: 0 }));
    });
  }
  const middle = (FROM + TO) / 2;
  sculpt.hidden('low', [0, LECTOR_BEAMS.low, FROM], (piece) => piece.box([0, LECTOR_BEAMS.low, middle], [0.08, 0.06, TO - FROM], { bone: 'root', color: 0xfff0b0, glow: 1, shade: 0 }));
  sculpt.hidden('high', [0, LECTOR_BEAMS.low, FROM], (piece) => piece.box([HIGH_ASIDE, LECTOR_BEAMS.high, middle], [0.08, 0.06, TO - FROM], { bone: 'root', color: 0xfff0b0, glow: 1, shade: 0 }));
  for (let index = 0; index < BULBS; index++) {
    const [, , z] = spotOf((index + 0.5) / BULBS);
    sculpt.hidden('high', [0, LECTOR_BEAMS.low, z], (piece) => piece.blob([HIGH_ASIDE, LECTOR_BEAMS.high, z], [0.14, 0.105, 0.135], 6, 3, { bone: 'root', color: COLOURS[(index + 2) % COLOURS.length], glow: 1, shade: 0 }));
  }
};

export function sculptLuces(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  gift(sculpt, -0.04, 0.48);
  bigBulb(sculpt);
  farPost(sculpt);
  garland(sculpt);
  return sculpt;
}
