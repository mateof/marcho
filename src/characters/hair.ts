import { Color, type Vector3 } from 'three';
import { mix } from './math';
import { onHead } from './face';
import type { Point } from './rig';
import type { Sculpt, Station } from './Sculpt';

export interface HairCap {
  color: number;
  streak: number;
  lift: number;
  crown?: number;
  columns?: number;
  rows?: number;
  line(around: number): number;
  flare?(around: number): number;
}

export function hairCap(sculpt: Sculpt, { color, streak, lift, crown = 0, columns = 18, rows = 3, line, flare = (around) => Math.max(0, Math.abs(around) - 1.4) * 0.035 }: HairCap): void {
  const base = new Color(color);
  const other = new Color(streak);
  sculpt.grid({
    columns,
    rows: rows + 1,
    bone: 'head',
    color: ({ u, v }) => base.clone().lerp(other, (Math.round(u * columns) % 2) * 0.55 + (v < 0.4 ? 0.2 : 0)),
    at: (u, v): Vector3 => {
      const around = Math.PI - u * Math.PI * 2;
      const row = v * (rows + 1);
      const share = Math.max(0, row - 1) / rows;
      const up = mix(line(around), Math.PI / 2, share);
      const height = mix(-0.01, 0.006 + crown + (lift + flare(around)) * (1 - share) ** 1.5, Math.min(1, row));
      return onHead(around, up, height);
    },
  });
}

export interface Lock {
  points: readonly Point[];
  sizes: readonly number[];
  flat?: number;
  color: number;
  tip?: number;
  sides?: number;
  bone?: string;
  front?: Point;
}

export function lock(sculpt: Sculpt, { points, sizes, flat = 0.7, color, tip = color, sides = 4, bone = 'head', front }: Lock): void {
  const base = new Color(color);
  const end = new Color(tip);
  const stations: Station[] = points.map((at, index) => ({ at, x: sizes[index], z: sizes[index] * flat }));
  sculpt.loft({ sides, bone, front, stations, color: ({ v }) => base.clone().lerp(end, v) });
}
