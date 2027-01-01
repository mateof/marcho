import { Color, Vector3 } from 'three';
import { TAU } from './math';
import type { Point } from './rig';
import type { Sculpt } from './Sculpt';

const GORES = 8;
const PROFILE = [[1, 0], [0.82, 0.41], [0.4, 0.68], [0, 0.76]] as const;

export function canopy(sculpt: Sculpt, bone: string, [x, y, z]: Point, radius: number, tones: readonly number[]): void {
  for (let gore = 0; gore < GORES; gore++) {
    const color = new Color(tones[gore % tones.length]);
    sculpt.grid({
      columns: 1,
      rows: PROFILE.length - 1,
      bone,
      shade: 0.3,
      color: () => color.clone(),
      at: (u, v) => {
        const [out, up] = PROFILE[Math.round(v * (PROFILE.length - 1))];
        const turn = ((gore + 1 - u) / GORES) * TAU;
        return new Vector3(x + Math.sin(turn) * out * radius, y + up * radius, z + Math.cos(turn) * out * radius);
      },
    });
  }
}
