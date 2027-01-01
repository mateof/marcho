import { Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import type { Point } from '../rig';
import type { Sculpt, Skin } from '../Sculpt';
import { TONES } from '../tones';

export interface BeadEye {
  bone: Skin;
  at: Point;
  size: number;
  lid: number;
  iris?: number;
  turn?: number;
  tilt?: number;
  rest?: number;
}

const lidPatch = (size: number, low: number) => (u: number, v: number): Vector3 => {
  const around = (u - 0.5) * 3.6;
  const rise = low + (Math.PI / 2 - low) * v;
  return new Vector3(-Math.sin(around) * Math.cos(rise), Math.sin(rise), Math.cos(around) * Math.cos(rise)).multiplyScalar(size);
};

const spotPatch = (size: number, [across, up]: readonly [number, number], reach: number, lift: number) => (u: number, v: number): Vector3 => {
  const turn = u * Math.PI * 2;
  const direction = new Vector3(across + Math.cos(turn) * reach * v, up + Math.sin(turn) * reach * v, 1).normalize();
  return direction.multiplyScalar(size * (lift + (1 - v) * reach * 0.12));
};

export function beadEye(sculpt: Sculpt, { bone, at, size, lid, iris = TONES.outline, turn = 0, tilt = 0, rest = 0.75 }: BeadEye): void {
  const place = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(-tilt, turn, 0, 'YXZ')), new Vector3(1, 1, 1));
  const [columns, rows] = size > 0.055 ? [7, 4] : [6, 3];
  sculpt.blob([0, 0, 0], [size, size, size], columns, rows, { bone, place, color: TONES.white, shade: 0.3 });
  const rim = new Color(iris);
  const pupil = new Color(0x140a1c);
  sculpt.grid({ columns: 9, rows: 2, bone, place, shade: 0, color: ({ v }) => (v > 0.9 ? rim.clone() : pupil.clone()), at: spotPatch(size, [0, 0], 0.72, 1.03) });
  sculpt.grid({ columns: 5, rows: 1, bone, place, color: 0xffffff, glow: 0.7, shade: 0, at: spotPatch(size, [0.24, 0.3], 0.22, 1.1) });
  sculpt.grid({ columns: 5, rows: 1, bone, place, color: lid, shade: 0.4, at: lidPatch(size * 1.14, rest), morphs: { blink: lidPatch(size * 1.14, -0.85) } });
}
