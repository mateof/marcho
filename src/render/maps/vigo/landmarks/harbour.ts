import type { ShapeBuilder } from '../../../core/ShapeBuilder';
import { ARCADE_HOUSE, type ArcadeHouse, arcadeHouse } from '../../../kit/landmarks/buildings';
import { fairyLights, laundry } from '../../../kit/landmarks/street';
import { CLOTHES, MATERIALS } from '../../../kit/materials';
import { BULBS, TONES } from '../tones';

const FRONT = ARCADE_HOUSE.depth / 2 + 0.34;

export function sailorHouse(shape: ShapeBuilder, x: number, { width, bays, floors, coat }: Pick<ArcadeHouse, 'width' | 'bays' | 'floors' | 'coat'>): void {
  const eaves = arcadeHouse(shape, x, { width, bays, floors, coat, trim: TONES.trim, tiles: TONES.tile, chimney: TONES.granite }) - 0.02;
  fairyLights(shape, [x - width / 2, eaves, FRONT], [x + width / 2, eaves, FRONT], { count: bays * 2 + 1, size: 0.22, sag: 0.1, colours: BULBS });
}

export function arcadeRow(shape: ShapeBuilder): void {
  sailorHouse(shape, -1.75, { width: 3.4, bays: 3, floors: 2, coat: TONES.granite });
  sailorHouse(shape, 1.75, { width: 3.4, bays: 3, floors: 1, coat: 0xbcb3a4 });
  laundry(shape, [0.3, 1.36], [3.2, 1.36], 2.62, CLOTHES);
  for (const [x, size] of [[-2.9, 0.5], [-2.2, 0.36]]) shape.dome(size, MATERIALS.net, { at: [x, 0, 2.1], scale: [1.3, 0.7, 1] }, 7, 2);
  for (const x of [-3, -2.5, -2.1]) shape.ball(0.13, MATERIALS.buoy, { at: [x, 0.36, 2.35] }, 5, 3);
}

export function upturnedBoat(shape: ShapeBuilder): void {
  for (const [x, color, turn] of [[-0.9, 0x2f6f9a, 0.2], [1.1, TONES.bauble, -0.3]] as const) {
    shape.placed([x, 0, 0], turn, (part) => {
      for (const across of [-0.6, 0.6]) part.box([0.2, 0.4, 1.2], MATERIALS.pole, { at: [across, 0.2, 0] }, 0.02);
      part.dome(1, color, { at: [0, 0.36, 0], scale: [1.25, 0.62, 0.6] }, 10, 3);
      part.box([2.2, 0.1, 0.1], MATERIALS.lime, { at: [0, 0.98, 0] }, 0.02);
    });
  }
}

export function islandBoat(shape: ShapeBuilder): void {
  const white = 0xfdf7ea;
  shape.box([5.6, 0.7, 2], white, { at: [0, 0.35, 0], glow: 0.1 }, 0.16);
  shape.cone(1, 1.6, 8, white, { at: [3.4, 0.4, 0], turn: [0, 0, -Math.PI / 2], scale: [0.36, 1, 1] });
  shape.box([5.7, 0.16, 2.06], 0x2f9fb0, { at: [0, 0.5, 0] }, 0.03);
  shape.box([1.3, 0.9, 1.4], white, { at: [1.8, 1.1, 0], glow: 0.1 }, 0.1);
  shape.panel(1, 0.4, MATERIALS.glass, { at: [1.8, 1.24, 0.72], glow: 0.3 });
  for (const x of [-2.4, 0.8]) for (const z of [-0.85, 0.85]) shape.rod([x, 0.7, z], [x, 1.9, z], 0.05, 4, MATERIALS.lime);
  for (let stripe = 0; stripe < 6; stripe++) shape.box([0.58, 0.08, 2], stripe % 2 ? white : 0xf0b53a, { at: [-2.25 + stripe * 0.58, 1.94, 0] }, 0.01);
  for (const [x, color] of [[-2, 0xe0467a], [-1.1, 0x3f7fd0], [-0.2, 0xff8f4a]] as const) {
    shape.ball(0.24, color, { at: [x, 0.92, 0.5] }, 7, 5);
    shape.ball(0.17, 0xe7b48c, { at: [x, 1.28, 0.5] }, 7, 5);
  }
  shape.ring(0.26, 0.09, 0xe0463f, { at: [1.8, 0.72, 1.04] }, 10, 5);
}
