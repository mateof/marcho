import { Color, Vector3 } from 'three';
import type { Point } from '../rig';
import { point, type Sculpt } from '../Sculpt';

const IRON = new Color(0x333a47);
const EDGE = new Color(0xc9d6df);
const BLADE_LENGTH = 0.125;
const FLAT = Math.PI / 4;

export function scraper(sculpt: Sculpt, bone: string, from: Point, to: Point, front: Point = [0, 0, 1]): void {
  const start = point(from);
  const along = point(to).sub(start);
  const length = along.length();
  along.divideScalar(length);
  const at = (reach: number): Point => {
    const { x, y, z } = new Vector3().copy(start).addScaledVector(along, reach);
    return [x, y, z];
  };
  const neck = length - BLADE_LENGTH;
  sculpt.loft({ sides: 4, front, bone, color: 0xc98a4a, stations: [{ at: at(0), x: 0.016, z: 0.016 }, { at: at(neck), x: 0.014, z: 0.014 }] });
  sculpt.loft({ sides: 4, front, bone, color: 0xff8a1f, stations: [{ at: at(0.03), x: 0.021, z: 0.021 }, { at: at(0.12), x: 0.021, z: 0.021 }] });
  sculpt.loft({
    sides: 4,
    front,
    turn: FLAT,
    bone,
    shade: 0.5,
    color: ({ v }) => (v > 0.9 ? EDGE : IRON).clone(),
    stations: [{ at: at(neck - 0.05), x: 0.024, z: 0.024 }, { at: at(neck), x: 0.026, z: 0.018 }, { at: at(neck + 0.014), x: 0.082, z: 0.012 }, { at: at(length - 0.022), x: 0.092, z: 0.01 }, { at: at(length), x: 0.094, z: 0.001 }],
  });
}
