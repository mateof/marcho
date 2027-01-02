import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { blocks } from '../../../kit/landmark';
import { sash } from '../../../kit/landmarks/buildings';
import { MATERIALS } from '../../../kit/materials';
import { rock } from '../../../kit/rocks';
import { TONES } from '../tones';

const STONES = [0x74828d, 0x84929b, 0x66737f] as const;
const { foam, lichen, quay, slate } = TONES;
const { lamp, lime } = MATERIALS;

function spray(shape: ShapeBuilder, x: number, z: number): void {
  for (const [across, up, size] of [[0, 0.4, 0.36], [-0.4, 0.26, 0.26], [0.4, 0.24, 0.28], [0.1, 0.9, 0.22]]) shape.ball(size, foam, { at: [x + across, up, z], glow: 0.1 }, 5, 3);
}

export function littleLighthouse(shape: ShapeBuilder): void {
  rock(shape, STONES[0], { x: -0.3, width: 6, height: 1.35, depth: 1.9, spin: 0.3 }, 9);
  rock(shape, STONES[1], { x: 2.3, z: 0.5, width: 2.2, height: 1.5, depth: 1, spin: 1 }, 7);
  blocks(shape, [
    [2.3, 1.3, 1.7, lime, 1, 1.5],
    [2.5, 0.14, 1.9, slate, 1, 2.2],
    [0.5, 0.86, 0.06, quay, 0.74, 1.36, 0.86],
  ]);
  sash(shape, 1.5, 1.62, 0.85, 0.46, 0.5, false);
  for (const [top, bottom, tall, y, color] of [[0.8, 0.86, 0.24, 1, slate], [0.56, 0.76, 3.4, 2.5, lime], [0.84, 0.66, 0.16, 4.26, slate], [0.8, 0.8, 0.08, 4.6, lime]]) shape.cylinder(top, bottom, tall, 12, color, { at: [-0.9, y, 0], glow: 0.12 });
  shape.cylinder(0.38, 0.38, 0.62, 8, lamp, { at: [-0.9, 4.7, 0], glow: 0.7 });
  shape.dome(0.48, slate, { at: [-0.9, 5, 0] }, 9, 3);
  spray(shape, -3, 0.5);
}

export const reef = (turn: number) => (shape: ShapeBuilder): void => {
  rock(shape, STONES[0], { x: -0.7, width: 2.3, height: 2.1, depth: 0.9, spin: turn }, 7, 4);
  rock(shape, STONES[1], { x: 0.9, z: 0.3, width: 1.9, height: 1.4, depth: 0.8, spin: turn + 1 }, 7);
  rock(shape, STONES[2], { x: 0.3, z: 0.9, width: 1.2, height: 0.7, depth: 0.5, spin: turn + 2 });
  spray(shape, 1.8, 0.4);
  for (const x of [-0.9, -0.3]) shape.ball(0.2, lichen, { at: [x, 1.2, 0.68], scale: [1.3, 0.8, 0.3] }, 5, 3);
};
