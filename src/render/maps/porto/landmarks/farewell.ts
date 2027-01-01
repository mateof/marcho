import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { dorna } from '../../../kit/landmarks/shore';
import { garland } from '../../../kit/landmarks/street';
import { MATERIALS } from '../../../kit/materials';
import type { Spot } from '../../index';
import { SEA_LEVEL } from '../../../maze/coast';

const QUAY_FROM = 9.2;
const PLANKS = 9;
const PLANK = 0.66;
const PETALS = [0xff8fb0, 0xffd34d, MATERIALS.lime];

function planter(shape: ShapeBuilder, [x, z]: readonly [number, number]): void {
  shape.cylinder(0.5, 0.4, 0.55, 8, MATERIALS.clay, { at: [x, 0.28, z] });
  shape.ball(0.52, MATERIALS.leaf, { at: [x, 0.66, z], scale: [1, 0.6, 1] }, 7, 4);
  PETALS.forEach((color, index) => {
    const turn = index * 2.1 + 0.6;
    shape.ball(0.17, color, { at: [x + Math.cos(turn) * 0.28, 0.98, z + Math.sin(turn) * 0.28] }, 5, 3);
  });
}

export function farewell(shape: ShapeBuilder, spot: Spot, isEastWest: boolean): void {
  const laid = (along: number, height: number, across: number): Triple => (isEastWest ? [along, height, across] : [across, height, along]);
  const put = (across: number, y: number, out: number): Triple => {
    const [x, z] = spot(across, out);
    return [x, y, z];
  };
  for (let slab = 0; slab < 4; slab++) {
    shape.box(laid(1.2, 0.08, 2.1), slab % 2 ? 0xd9c7e8 : 0xfff1dc, { at: put(slab % 2 ? 0.12 : -0.12, 0.03, 4.1 + slab * 1.38) }, 0.03);
  }
  for (let plank = 0; plank < PLANKS; plank++) {
    shape.box(laid(PLANK - 0.1, 0.14, 2.2), plank % 2 ? MATERIALS.plank : 0xb98352, { at: put(0, 0.05, QUAY_FROM + plank * PLANK) }, 0.03);
  }
  for (const out of [10.4, 14.3]) {
    for (const side of [-1.15, 1.15]) shape.cylinder(0.15, 0.17, 2, 6, MATERIALS.darkWood, { at: put(side, -0.35, out) });
  }
  const [boatX, boatZ] = spot(-2.5, 13);
  dorna(shape, boatX, SEA_LEVEL - 0.1, boatZ, isEastWest ? 0.15 : Math.PI / 2 - 0.15, 0xe0463f, true);
  for (const side of [-1, 1]) garland(shape, spot(side * 2.3, 6.2), spot(side * 2.3, 9.6), 2.5, 6);
  for (const out of [5.6, 10]) planter(shape, spot(-3.4, out - 0.6));
  planter(shape, spot(3.4, 9.4));
}
