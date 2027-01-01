import type { ShapeBuilder, Triple } from '../../../core/ShapeBuilder';
import { MATERIALS } from '../../../kit/materials';

export function townHouse(shape: ShapeBuilder, x: number, z: number, color: number, height: number): void {
  const width = 2.5;
  const depth = 2;
  shape.box([width, height, depth], color, { at: [x, height / 2, z] }, 0.06);
  shape.roof([depth + 0.4, 0.95, width + 0.25], MATERIALS.tileOfPorto, { at: [x, height, z], turn: [0, Math.PI / 2, 0] });
  const front = z + depth / 2 + 0.02;
  for (let y = 2; y + 0.4 < height; y += 1.25) {
    shape.box([width * 0.84, 0.95, 0.22], MATERIALS.lime, { at: [x, y, front] }, 0.03);
    for (let pane = 0; pane < 4; pane++) shape.panel(width * 0.15, 0.7, MATERIALS.glassOfPorto, { at: [x + (pane - 1.5) * width * 0.2, y, front + 0.12], glow: 0.18 });
  }
  shape.panel(0.62, 1.15, MATERIALS.doorOfPorto, { at: [x - 0.55, 0.58, front] });
  shape.panel(0.85, 0.7, MATERIALS.darkGlass, { at: [x + 0.5, 0.75, front], glow: 0.15 });
  shape.box([1.1, 0.08, 0.5], 0xf2a65a, { at: [x + 0.5, 1.2, front + 0.2], turn: [0.35, 0, 0] }, 0.02);
}

export function chapel(shape: ShapeBuilder, x: number, z: number): void {
  const stone = 0xd9cfc0;
  shape.box([2.6, 2.3, 3], stone, { at: [x, 1.15, z] }, 0.06);
  shape.roof([2.9, 1.1, 3.1], MATERIALS.tileOfPorto, { at: [x, 2.3, z] });
  shape.box([1.3, 1.7, 0.7], stone, { at: [x, 3.6, z + 1.3] }, 0.06);
  shape.panel(0.62, 0.8, MATERIALS.darkGlass, { at: [x, 3.75, z + 1.67] });
  shape.ball(0.26, MATERIALS.brass, { at: [x, 3.62, z + 1.68], scale: [1, 1.2, 0.5] }, 8, 5);
  shape.cone(0.95, 0.9, 4, stone, { at: [x, 4.85, z + 1.3], turn: [0, Math.PI / 4, 0], scale: [1, 1, 0.6] });
  shape.box([0.1, 0.62, 0.1], MATERIALS.lime, { at: [x, 5.5, z + 1.3] }, 0.02);
  shape.box([0.4, 0.1, 0.1], MATERIALS.lime, { at: [x, 5.58, z + 1.3] }, 0.02);
  shape.panel(0.8, 1.35, MATERIALS.darkWood, { at: [x, 0.68, z + 1.52] });
}

export function bus(shape: ShapeBuilder, x: number, z: number): void {
  shape.box([4.6, 1.5, 1.75], 0xf2c14e, { at: [x, 1.15, z] }, 0.22);
  shape.box([4.62, 0.26, 1.77], 0xd0424b, { at: [x, 0.8, z] }, 0.04);
  for (let pane = 0; pane < 5; pane++) shape.panel(0.66, 0.56, MATERIALS.glassOfPorto, { at: [x - 1.75 + pane * 0.8, 1.42, z + 0.885], glow: 0.15 });
  shape.panel(0.4, 1, MATERIALS.darkGlass, { at: [x + 2.0, 1.12, z + 0.885] });
  for (const side of [-1.45, 1.45]) {
    shape.cylinder(0.38, 0.38, 1.86, 10, MATERIALS.tyre, { at: [x + side, 0.38, z], turn: [Math.PI / 2, 0, 0] });
    shape.cylinder(0.17, 0.17, 1.9, 8, MATERIALS.steel, { at: [x + side, 0.38, z], turn: [Math.PI / 2, 0, 0] });
  }
}

export function garland(shape: ShapeBuilder, [fromX, fromZ]: readonly [number, number], [toX, toZ]: readonly [number, number], height: number, flags: number): void {
  const colours = [0xff6b3d, 0x5fe3c0, 0xffd34d, 0xb79bff];
  const at = (share: number): Triple => [fromX + (toX - fromX) * share, height - Math.sin(share * Math.PI) * 0.7, fromZ + (toZ - fromZ) * share];
  for (const [x, z] of [[fromX, fromZ], [toX, toZ]]) shape.rod([x, 0, z], [x, height, z], 0.08, 6, MATERIALS.lime);
  for (let flag = 0; flag < flags; flag++) {
    shape.rod(at(flag / flags), at((flag + 1) / flags), 0.02, 3, MATERIALS.cord);
    const [x, y, z] = at((flag + 0.5) / flags);
    shape.cone(0.24, 0.5, 4, colours[flag % 4], { at: [x, y - 0.24, z], turn: [Math.PI, 0, 0], scale: [1, 1, 0.2] });
  }
}

export function bunting(shape: ShapeBuilder, x: number, z: number, width: number, height: number): void {
  garland(shape, [x - width / 2, z], [x + width / 2, z], height, 10);
}
