import type { ShapeBuilder, Triple } from '../../core/ShapeBuilder';
import { MATERIALS } from '../materials';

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

export function laundry(shape: ShapeBuilder, [fromX, fromZ]: readonly [number, number], [toX, toZ]: readonly [number, number], height: number, colours: readonly number[]): void {
  const at = (share: number): Triple => [fromX + (toX - fromX) * share, height - Math.sin(share * Math.PI) * 0.22, fromZ + (toZ - fromZ) * share];
  for (const [x, z] of [[fromX, fromZ], [toX, toZ]]) shape.rod([x, 0, z], [x, height + 0.1, z], 0.07, 5, MATERIALS.lime);
  colours.forEach((color, index) => {
    const share = (index + 0.5) / colours.length;
    shape.rod(at(index / colours.length), at((index + 1) / colours.length), 0.02, 3, MATERIALS.cord);
    const [x, y, z] = at(share);
    const wide = ((toX - fromX) / colours.length) * 0.74;
    shape.box([wide, 0.62 + (index % 2) * 0.2, 0.04], color, { at: [x, y - 0.36 - (index % 2) * 0.1, z] }, 0.01);
  });
}

interface FairyLights {
  count: number;
  size: number;
  sag?: number;
  colours?: readonly number[];
}

const TOWARDS_THE_CAMERA = -0.9;

export function fairyLights(shape: ShapeBuilder, [fromX, fromY, fromZ]: Triple, [toX, toY, toZ]: Triple, { count, size, sag = 0, colours = [MATERIALS.lamp] }: FairyLights): void {
  for (let bulb = 0; bulb < count; bulb++) {
    const share = (bulb + 0.5) / count;
    const at: Triple = [fromX + (toX - fromX) * share, fromY + (toY - fromY) * share - Math.sin(share * Math.PI) * sag, fromZ + (toZ - fromZ) * share];
    shape.panel(size, size, colours[bulb % colours.length], { at, turn: [TOWARDS_THE_CAMERA, 0, Math.PI / 4], glow: 0.9 });
  }
}
