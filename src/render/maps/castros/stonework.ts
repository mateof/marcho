import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry } from 'three';
import type { PaintedShape } from '../../core/PaintedShape';
import type { ShapeBuilder, Triple } from '../../core/ShapeBuilder';
import { COAT, opening, SHADE } from '../../kit/facade';
import { MATERIALS } from '../../kit/materials';
import { crate } from '../../kit/solids';
import { TONES } from './tones';

export type Layers = Pick<PaintedShape, 'coat' | 'fixed' | 'roof'>;

const STEPS_A_TURN = 9;

export const inOne = (shape: ShapeBuilder): Layers => ({ coat: shape, fixed: shape, roof: shape });

export function drum(shape: ShapeBuilder, [x, y, z]: Triple, bottom: number, top: number, height: number, sides: number, color: number = SHADE, glow = 0): void {
  shape.add(new CylinderGeometry(top, bottom, height, sides, 1, true), color, { at: [x, y + height / 2, z], glow });
}

export function boulder(shape: ShapeBuilder, at: Triple, scale: Triple, color: number, turn: number): void {
  shape.add(new IcosahedronGeometry(1, 0), color, { at, scale, turn: [0.3, turn, 0] });
}

export function hut({ coat, fixed, roof }: Layers, [x, y, z]: Triple, radius: number, eaves: number, top: number, sides: number, wall: number = SHADE, thatch: number = SHADE): void {
  const tall = top - eaves + 0.16;
  drum(coat, [x, y, z], radius, radius * 0.96, eaves, sides, wall, COAT.glow);
  drum(roof, [x, y + eaves - 0.16, z], radius * 1.22, 0, tall, sides, thatch);
  for (const share of [0.24, 0.5]) drum(fixed, [x, y + eaves - 0.16 + tall * share, z], radius * 1.22 * (1 - share) + 0.05, radius * 1.22 * (1 - share), 0.07, sides, MATERIALS.straw);
  opening(fixed, { x, y: y + eaves * 0.44, width: radius * 0.62, height: eaves * 0.84, z: z + radius }, TONES.hollow, TONES.paleStone);
}

export function bastion({ coat, fixed, roof }: Layers, [x, y, z]: Triple, radius: number, height: number, wall: number = SHADE, slab: number = SHADE): void {
  drum(coat, [x, y, z], radius, radius * 0.96, height, 12, wall, COAT.glow);
  drum(fixed, [x, y + height, z], radius, 0, 0.03, 12, TONES.rampartWalk);
  for (let index = 0; index < 7; index++) {
    const turn = (index / 7) * Math.PI * 2 + 0.2;
    roof.placed([x + Math.sin(turn) * radius * 0.92, y + height + 0.24, z + Math.cos(turn) * radius * 0.92], Math.cos(turn) < 0 ? turn + Math.PI : turn, (part) => crate(part, [radius * 0.54, 0.5 + (index % 2) * 0.12, 0.16], slab, [0, 0, 0]));
  }
}

function spiral(radius: number, turns: number): BufferGeometry {
  const steps = Math.round(turns * STEPS_A_TURN);
  const thick = radius * 0.16;
  const rim = (step: number, out: number): Triple => {
    const reach = (step / steps) * (radius - thick) + out * thick;
    const turn = (step / STEPS_A_TURN) * Math.PI * 2;
    return [Math.cos(turn) * reach, Math.sin(turn) * reach, 0];
  };
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(Array.from({ length: steps }, (_, step) => [rim(step, 0), rim(step, 1), rim(step + 1, 1), rim(step, 0), rim(step + 1, 1), rim(step + 1, 0)]).flat(2), 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function engravedSlab({ roof, fixed }: Layers, [x, y, z]: Triple, size: number, color: number, spirals: readonly Triple[]): void {
  const lean = 0.55;
  roof.box([size, size * 0.92, size * 0.19], color, { at: [x, y, z], turn: [-lean, 0, 0] }, size * 0.07);
  const out = size * 0.095 + 0.02;
  for (const [across, up, radius] of spirals) fixed.add(spiral(radius * size, radius * 12), 0xe9e2d2, { at: [x + across * size, y + up * size * Math.cos(lean) + out * Math.sin(lean), z - up * size * Math.sin(lean) + out * Math.cos(lean)], turn: [-lean, 0, 0], glow: 0.35 });
}
