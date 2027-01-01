import { Color, Vector3 } from 'three';
import { SIDES } from '../limbs';
import { TAU } from '../math';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';
import { beadEye } from './eyes';
import { LECTOR_BEAMS, LECTOR_SPAN } from './lector';

export const LUCES_MORPHS = ['blink', 'dots', 'low', 'high'] as const;

const NECK = 0.56;

export const LUCES_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'head', parent: 'root', at: [0, NECK, -0.04] },
];

const FROM = 0.28;
const TO = LECTOR_SPAN - 0.14;
const GROUND = 0.04;
const STAR = 1.26;
const BULBS = 8;
const CORD = 0x24543f;
const WRAP = 0x2f9f6a;
const SHADE = new Color(0x237a52);
const COLOURS = [0xffc22e, 0xff5a4a, 0x6fe08a, 0x6fc8ff] as const;
const GLASS = new Color(0xffe08a);
const TIP = new Color(0xfff6d0);

const gift = (sculpt: Sculpt, z: number, size: number): void => {
  sculpt.box([0, size / 2, z], [size, size, size], { bone: 'root', color: ({ v }) => (v > 0.5 ? new Color(WRAP) : SHADE.clone()) });
  sculpt.box([0, size - 0.03, z], [size + 0.05, 0.09, size + 0.05], { bone: 'root', color: WRAP });
  for (const [wide, deep] of [[0.1, size + 0.07], [size + 0.07, 0.1]]) sculpt.box([0, size / 2 + 0.01, z], [wide, size + 0.05, deep], { bone: 'root', color: TONES.gold, glow: 0.08 });
};

const bulbFolk = (sculpt: Sculpt): void => {
  const z = -0.04;
  sculpt.loft({ sides: 10, bone: 'head', color: ({ v }) => new Color(Math.round(v * 5) % 2 ? 0x8f9ab0 : 0xd6deea), stations: [{ at: [0, 0.48, z], x: 0.13, z: 0.13 }, { at: [0, 0.54, z], x: 0.155, z: 0.155 }, { at: [0, 0.58, z], x: 0.13, z: 0.13 }, { at: [0, 0.63, z], x: 0.16, z: 0.16 }, { at: [0, 0.67, z], x: 0.135, z: 0.135 }, { at: [0, 0.71, z], x: 0.16, z: 0.16 }] });
  sculpt.loft({ sides: 12, bone: 'head', glow: 0.3, shade: 0.35, color: ({ v }) => GLASS.clone().lerp(TIP, v * 0.8), stations: [{ at: [0, 0.68, z], x: 0.13, z: 0.13 }, { at: [0, 0.8, z], x: 0.24, z: 0.22 }, { at: [0, 1, z], x: 0.33, z: 0.3 }, { at: [0, 1.17, z], x: 0.3, z: 0.28 }, { at: [0, 1.3, z], x: 0.17, z: 0.16 }, { at: [0, 1.35, z], x: 0, z: 0 }] });
  for (const side of SIDES) {
    beadEye(sculpt, { bone: 'head', at: [side * 0.13, 1.08, z + 0.235], size: 0.095, lid: 0xe0a53a, iris: 0x8a4fc0, turn: side * 0.15, tilt: 0.25, rest: 0.6 });
    sculpt.blob([side * 0.22, 0.95, z + 0.2], [0.06, 0.045, 0.04], 6, 2, { bone: 'head', color: 0xff9a6a, shade: 0.2 });
    sculpt.loft({ sides: 4, bone: 'head', front: [0, 0, 1], color: 0xa85a1a, shade: 0.2, stations: [{ at: [side * 0.04, 1.2, z + 0.25], x: 0.016, z: 0.02 }, { at: [side * 0.2, 1.23, z + 0.21], x: 0.022, z: 0.02 }] });
  }
  sculpt.blob([0, LECTOR_BEAMS.high, z + 0.31], [0.08, 0.05, 0.03], 8, 3, { bone: 'head', color: 0x7a2f3a, shade: 0.2 });
};

const farPost = (sculpt: Sculpt): void => {
  const z = LECTOR_SPAN;
  gift(sculpt, z, 0.3);
  sculpt.loft({ sides: 6, bone: 'root', color: ({ v }) => new Color(Math.round(v * 7) % 2 ? TONES.white : 0xd02f45), stations: Array.from({ length: 8 }, (_, index) => ({ at: [0, 0.3 + index * 0.115, z] as Point, x: 0.05, z: 0.05 })) });
  const star: Point[] = Array.from({ length: 11 }, (_, index) => {
    const reach = index % 2 ? 0.1 : 0.23;
    return [0, STAR + Math.cos((index / 10) * TAU) * reach, z + Math.sin((index / 10) * TAU) * reach];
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
      return v === 0.5 ? new Vector3(...star[Math.round(u * 10)]) : new Vector3((v - 0.5) * 0.16, STAR, z);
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
  sculpt.moved('low', taut, (piece) => piece.loft({ sides: 4, bone: 'root', front: [0, 1, 0], color: CORD, stations: Array.from({ length: cuts + 1 }, (_, index) => ({ at: spotOf(index / cuts), x: 0.022, z: 0.022 })) }));
  for (let index = 0; index < BULBS; index++) {
    const share = (index + 0.5) / BULBS;
    const at = spotOf(share);
    const color = COLOURS[index % COLOURS.length];
    sculpt.moved('low', taut, (piece) => {
      piece.blob([at[0], at[1] + 0.02, at[2]], [0.055, 0.055, 0.065], 4, 2, { bone: 'root', color: new Color(color).multiplyScalar(0.55).getHex() });
      piece.hidden('dots', [at[0], at[1] + 0.02, at[2]], (lit) => lit.blob([at[0], at[1] + 0.02, at[2]], [0.1, 0.09, 0.105], 5, 3, { bone: 'root', color, glow: 1, shade: 0 }));
    });
  }
  const middle = (FROM + TO) / 2;
  sculpt.hidden('low', [0, LECTOR_BEAMS.low, FROM], (piece) => piece.box([0, LECTOR_BEAMS.low, middle], [0.05, 0.05, TO - FROM], { bone: 'root', color: 0xfff0b0, glow: 1, shade: 0 }));
  sculpt.hidden('high', [0, LECTOR_BEAMS.low, FROM], (piece) => piece.box([0, LECTOR_BEAMS.high, middle], [0.05, 0.05, TO - FROM], { bone: 'root', color: 0xfff0b0, glow: 1, shade: 0 }));
  for (let index = 0; index < BULBS; index++) {
    const [, , z] = spotOf((index + 0.5) / BULBS);
    sculpt.hidden('high', [0, LECTOR_BEAMS.low, z], (piece) => piece.blob([0, LECTOR_BEAMS.high, z], [0.1, 0.09, 0.105], 5, 3, { bone: 'root', color: COLOURS[(index + 2) % COLOURS.length], glow: 1, shade: 0 }));
  }
};

export function sculptLuces(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  gift(sculpt, -0.04, 0.48);
  bulbFolk(sculpt);
  farPost(sculpt);
  garland(sculpt);
  return sculpt;
}
