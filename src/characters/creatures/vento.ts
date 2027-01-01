import { Color } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { TONES } from '../tones';

const IRON = new Color(0x3d5a66);
const EDGE = new Color(0x6f95a0);
const GLASS = 0xffe39a;
const LEAN = 0.16;
const LAMP_AT: Point = [0, 1.02, LEAN];

export const VENTO_MORPHS = ['lift'] as const;

export const VENTO_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'lamp', parent: 'root', at: LAMP_AT },
  { name: 'bill', parent: 'root', at: [0.05, 0.84, 0.17] },
  { name: 'ticket', parent: 'root', at: [-0.05, 0.6, 0.11] },
];

const post = (sculpt: Sculpt): void => {
  sculpt.loft({
    sides: 7,
    bone: 'root',
    color: ({ u }) => IRON.clone().lerp(EDGE, Math.round(u * 7) % 3 === 0 ? 0.6 : 0),
    stations: [
      { at: [0, 0, 0], x: 0.2, z: 0.2 },
      { at: [0, 0.09, 0], x: 0.2, z: 0.2 },
      { at: [0, 0.16, 0], x: 0.1, z: 0.1 },
      { at: [0, 0.34, 0.01], x: 0.06, z: 0.06 },
      { at: [0, 0.72, 0.06], x: 0.05, z: 0.05 },
      { at: LAMP_AT, x: 0.045, z: 0.045 },
    ],
  });
};

const lantern = (sculpt: Sculpt): void => {
  const [x, y, z] = LAMP_AT;
  sculpt.loft({ sides: 6, bone: 'lamp', color: GLASS, glow: 0.45, shade: 0.3, stations: [{ at: [x, y + 0.03, z], x: 0.1, z: 0.1 }, { at: [x, y + 0.27, z], x: 0.17, z: 0.17 }] });
  sculpt.loft({ sides: 6, bone: 'lamp', color: IRON.getHex(), stations: [{ at: [x, y - 0.02, z], x: 0, z: 0 }, { at: [x, y - 0.02, z], x: 0.12, z: 0.12 }, { at: [x, y + 0.04, z], x: 0.12, z: 0.12 }] });
  sculpt.loft({ sides: 6, bone: 'lamp', color: ({ v }) => IRON.clone().lerp(EDGE, v * 0.7), stations: [{ at: [x, y + 0.26, z], x: 0.22, z: 0.22 }, { at: [x, y + 0.3, z], x: 0.21, z: 0.21 }, { at: [x, y + 0.42, z], x: 0.06, z: 0.06 }, { at: [x, y + 0.48, z], x: 0, z: 0 }] });
};

const paper = (sculpt: Sculpt, bone: 'bill' | 'ticket', [x, y, z]: Point, [wide, tall]: readonly [number, number], color: number): void => {
  sculpt.moved('lift', ([atX, atY, atZ]) => [x + (atX - x) * 1.25, y + (atY - y) * 1.25, atZ], (piece) => {
    piece.box([x, y - tall / 2, z + 0.012], [wide, tall, 0.018], { bone, color, shade: 0.3, glow: 0.1 });
    for (const line of [0.3, 0.55]) piece.box([x, y - tall * line, z + 0.024], [wide * 0.66, tall * 0.1, 0.008], { bone, color: 0x5d6f96, shade: 0 });
  });
};

export function sculptVento(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  post(sculpt);
  lantern(sculpt);
  const [, , bill, ticket] = VENTO_BONES;
  paper(sculpt, 'bill', bill.at, [0.3, 0.38], TONES.white);
  paper(sculpt, 'ticket', ticket.at, [0.22, 0.28], TONES.paleGold);
  return sculpt;
}
