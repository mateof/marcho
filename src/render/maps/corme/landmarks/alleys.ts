import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { gabledHouse } from '../../../kit/landmarks/buildings';
import { laundry } from '../../../kit/landmarks/street';
import { MATERIALS } from '../../../kit/materials';
import { TONES } from '../tones';

const { lime } = MATERIALS;

export function thinHouse(shape: ShapeBuilder): void {
  for (const [x, width, floors, coat] of [[-1.95, 2, 2, lime], [0.05, 1.25, 3, TONES.ochre], [2, 2.1, 2, TONES.sky]]) gabledHouse(shape, x, { width, depth: 2.2, floors, coat, tiles: TONES.tile });
}

export function alleyLaundry(shape: ShapeBuilder): void {
  laundry(shape, [-1.9, 0], [1.9, 0], 2.3, [lime, TONES.sky, lime, TONES.red, lime]);
}
