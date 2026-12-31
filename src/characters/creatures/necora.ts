import { Color, Vector3 } from 'three';
import type { BoneSpec, Point } from '../rig';
import { type Detail, Sculpt } from '../Sculpt';
import { beadEye } from './eyes';

const SHELL = new Color(0x4f3450);
const LIGHT = new Color(0x8a5f78);
const BLUE = new Color(0x3f7fd0);
const TEAL = new Color(0x6fd0e0);

export const NECORA_MORPHS = ['blink', 'snap'] as const;

export const NECORA_BONES: readonly BoneSpec[] = [
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'clawL', parent: 'root', at: [0.18, 0.22, 0.1] },
  { name: 'clawR', parent: 'root', at: [-0.18, 0.22, 0.1] },
  { name: 'legsA', parent: 'root', at: [0, 0.2, 0] },
  { name: 'legsB', parent: 'root', at: [0, 0.2, 0] },
];

const claw = (sculpt: Sculpt, side: number): void => {
  const bone = side > 0 ? 'clawL' : 'clawR';
  sculpt.loft({ sides: 4, bone, front: [0, 1, 0], color: BLUE.getHex(), stations: [{ at: [side * 0.17, 0.21, 0.08], x: 0.035, z: 0.035 }, { at: [side * 0.3, 0.2, 0.2], x: 0.04, z: 0.04 }, { at: [side * 0.24, 0.19, 0.3], x: 0.05, z: 0.05 }] });
  const finger = (piece: Sculpt, way: number): void => {
    piece.loft({ sides: 4, bone, front: [0, 1, 0], color: ({ v }) => LIGHT.clone().lerp(TEAL, v), stations: [{ at: [side * 0.235 + way * 0.035, 0.19, 0.28], x: 0.045, z: 0.05 }, { at: [side * 0.235 + way * 0.075, 0.19, 0.38], x: 0.032, z: 0.036 }, { at: [side * 0.235 + way * 0.035, 0.19, 0.47], x: 0, z: 0 }] });
  };
  finger(sculpt, -side);
  sculpt.moved('snap', ([x, y, z]) => {
    const [across, along] = [x - side * 0.24, z - 0.28];
    const turn = -side * 0.62;
    return [side * 0.24 + across * Math.cos(turn) + along * Math.sin(turn), y, 0.28 - across * Math.sin(turn) + along * Math.cos(turn)];
  }, (piece) => finger(piece, side));
};

export function sculptNecora(detail?: Detail): Sculpt {
  const sculpt = new Sculpt(detail);
  sculpt.grid({
    columns: 10,
    rows: 4,
    bone: 'root',
    color: ({ u, v, y }) => (y < 0.18 ? new Color(0xe8c8c0) : SHELL.clone().lerp(LIGHT, (Math.round(u * 10 + v * 4) % 2) * 0.5)),
    at: (u, v) => {
      const turn = u * Math.PI * 2;
      const rise = (v - 0.5) * Math.PI;
      const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
      const jag = Math.sin(turn) > 0.2 ? 1 + (Math.round(u * 10) % 2) * 0.08 : 1;
      return new Vector3(Math.cos(turn) * ring * 0.27 * jag, 0.21 + Math.sin(rise) * 0.1, Math.sin(turn) * ring * 0.18 * jag);
    },
  });
  for (const side of [-1, 1]) {
    beadEye(sculpt, { bone: 'root', at: [side * 0.075, 0.33, 0.13], size: 0.062, lid: 0x6a4466, iris: 0xc4263c, turn: side * 0.15, tilt: 0.3, rest: 0.6 });
    claw(sculpt, side);
    [0.06, -0.03, -0.12].forEach((z, index) => {
      const paddle = index === 2;
      const path: Point[] = [[side * 0.22, 0.2, z], [side * 0.36, 0.24, z * 1.6], [side * (paddle ? 0.45 : 0.43), paddle ? 0.1 : 0, z * 2.2 - (paddle ? 0.05 : 0)]];
      sculpt.loft({ sides: 3, bone: (index + (side > 0 ? 0 : 1)) % 2 ? 'legsA' : 'legsB', front: [0, 0, 1], color: ({ v }) => BLUE.clone().lerp(TEAL, v), stations: path.map((at, step) => ({ at, x: [0.026, 0.026, paddle ? 0.02 : 0][step], z: [0.026, 0.026, paddle ? 0.05 : 0][step] })) });
    });
  }
  return sculpt;
}
