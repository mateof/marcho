import type { ShapeBuilder } from '../../core/ShapeBuilder';

export function palm(shape: ShapeBuilder, x: number, z: number, height: number): void {
  const lean = 0.35;
  const trunk = 4;
  const at = (share: number): readonly [number, number, number] => [x + lean * share ** 2, height * share, z];
  for (let part = 0; part < trunk; part++) shape.rod(at(part / trunk), at((part + 1) / trunk), 0.2 - part * 0.022, 6, part % 2 ? 0x8d6a4c : 0x7a5a40);
  const [topX, topY] = at(1);
  shape.ball(0.24, 0xa87a3d, { at: [topX, topY, z] }, 6, 4);
  const fronds = 9;
  for (let frond = 0; frond < fronds; frond++) {
    const turn = (frond / fronds) * Math.PI * 2 + 0.3;
    const color = frond % 2 ? 0x4f8a4a : 0x3f7340;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    shape.cone(0.24, 1.1, 4, color, { at: [topX + cos * 0.52, topY + 0.22, z + sin * 0.52], turn: [0, -turn, -Math.PI / 2 + 0.35], scale: [0.35, 1, 1] });
    shape.cone(0.24, 1.1, 4, color, { at: [topX + cos * 1.28, topY - 0.12, z + sin * 1.28], turn: [0, -turn, -Math.PI / 2 - 0.65], scale: [0.3, 1, 1] });
  }
}

export function pine(shape: ShapeBuilder, height: number): void {
  shape.cylinder(0.14, 0.24, height * 0.6, 6, 0x7a5238, { at: [0, height * 0.3, 0] });
  for (const [share, radius, x] of [[0.55, 1.15, 0.2], [0.72, 1.3, -0.25], [0.9, 0.95, 0.1]]) {
    shape.dome(radius, share > 0.7 ? 0x3f7a55 : 0x336a4c, { at: [x, height * share, 0], scale: [1.1, 0.5, 1] }, 7, 3);
  }
}
