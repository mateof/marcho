import { Vector3 } from 'three';
import { TAU } from '../math';
import { printed } from '../prints';
import type { Sculpt } from '../Sculpt';
import type { Mend } from './pieces';

const WIDE = 0.14;
const TALL = 0.115;

export function sewMend(sculpt: Sculpt, { turn, height, x, z, slope, bone }: Mend): void {
  const on = (u: number, v: number, lift: number): Vector3 => {
    const around = (turn + (u - 0.5) * WIDE) * TAU;
    const up = (v - 0.5) * TALL;
    const out = lift - up * slope;
    return new Vector3(Math.cos(around) * (x + out), height + up, Math.sin(around) * (z + out));
  };
  const { x: insideX, y: insideY, z: insideZ } = on(0.5, 0.5, -0.06);
  sculpt.hidden('patched', [insideX, insideY, insideZ], (piece) => piece.grid({ columns: 2, rows: 2, bone, color: 0xffffff, shade: 0.4, print: printed('mend'), at: (u, v) => on(u, v, 0.012) }));
}
