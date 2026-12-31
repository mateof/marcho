import { Color, Vector3 } from 'three';
import type { Point } from '../rig';
import { point, type Sculpt } from '../Sculpt';

const IRON = new Color(0x7f8c9c);
const SHARP = new Color(0xdbe6ee);

export function scraper(sculpt: Sculpt, bone: string, from: Point, to: Point, front: Point = [0, 0, 1]): void {
  const start = point(from);
  const along = point(to).sub(start);
  const at = (share: number): Point => {
    const { x, y, z } = new Vector3().copy(start).addScaledVector(along, share);
    return [x, y, z];
  };
  sculpt.loft({ sides: 4, front, bone, color: 0xc98a4a, stations: [{ at: at(0.01), x: 0.017, z: 0.017 }, { at: at(0.78), x: 0.015, z: 0.015 }] });
  sculpt.loft({ sides: 4, front, bone, color: 0xff8a1f, stations: [{ at: at(0.05), x: 0.022, z: 0.022 }, { at: at(0.16), x: 0.022, z: 0.022 }] });
  sculpt.loft({
    sides: 4,
    front,
    bone,
    color: ({ v }) => (v > 0.7 ? SHARP : IRON).clone(),
    stations: [{ at: at(0.72), x: 0.021, z: 0.021 }, { at: at(0.8), x: 0.023, z: 0.02 }, { at: at(0.84), x: 0.05, z: 0.012 }, { at: at(0.97), x: 0.066, z: 0.009 }, { at: at(1), x: 0.062, z: 0.002 }],
  });
}
