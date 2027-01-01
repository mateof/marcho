import { type BufferGeometry, Color, LatheGeometry, type Material, Mesh, Vector2 } from 'three';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { type Corner, faces } from '../kit/solids';
import type { LandLook } from '../maps';
import { LAND_LEVEL } from './coast';
import { scatter } from './wallLayout';

const FIELD = 9;
const FIELDS_OUT = 84;
const HORIZON = 450;
const HIDDEN = 8;
const MIST = { from: 13, to: 58, top: 9, clears: 0.6 };
const HILLS = 36;
const SLOPES = 5;
const HILL_OAKS = 7;
const COPSES = 64;
const COPSE_FROM = 13;

type Quad = readonly [Corner, Corner, Corner, Corner];

function around(half: number, turn: number, out: number): readonly [x: number, z: number] {
  const [x, z] = [Math.cos(turn), Math.sin(turn)];
  const reach = (half + out) / Math.max(Math.abs(x), Math.abs(z));
  return [x * reach, z * reach];
}

function layFields(shape: ShapeBuilder, half: number, seed: number, tones: readonly number[]): void {
  const side = Math.ceil((half + FIELDS_OUT) / FIELD);
  const edge = side * FIELD;
  const corner = (column: number, row: number): Corner => {
    const isEdge = Math.max(Math.abs(column), Math.abs(row)) === side;
    const shift = (salt: number): number => (isEdge ? 0 : (scatter(column * 97 + row, salt, seed) - 0.5) * FIELD * 0.55);
    return [column * FIELD + shift(1), LAND_LEVEL, row * FIELD + shift(2)];
  };
  const fields = tones.map((): Quad[] => []);
  for (let row = -side; row < side; row++) {
    for (let column = -side; column < side; column++) {
      if (Math.max(Math.abs(column + 0.5), Math.abs(row + 0.5)) * FIELD < half + HIDDEN - FIELD / 2) continue;
      const tone = Math.floor(scatter(column * 89 + row, 3, seed) * tones.length);
      fields[tone].push([corner(column, row + 1), corner(column + 1, row + 1), corner(column + 1, row), corner(column, row)]);
    }
  }
  fields.forEach((quads, tone) => void (quads.length > 0 && shape.add(faces(quads), tones[tone])));
  const strip = (west: number, east: number, north: number, south: number): Quad => [[west, LAND_LEVEL, south], [east, LAND_LEVEL, south], [east, LAND_LEVEL, north], [west, LAND_LEVEL, north]];
  shape.add(faces([strip(-HORIZON, HORIZON, -HORIZON, -edge), strip(-HORIZON, HORIZON, edge, HORIZON), strip(-HORIZON, -edge, -edge, edge), strip(edge, HORIZON, -edge, edge)]), tones[0]);
}

function plantOak(shape: ShapeBuilder, [x, y, z]: Corner, size: number, { oak, trunk }: LandLook): void {
  shape.cone(0.36, 3, 4, trunk, { at: [x, y + 1.3, z] });
  shape.ball(size, oak, { at: [x, y + 1.3 + size, z], scale: [1, 0.84, 1] }, 7, 3);
}

function raiseHills(shape: ShapeBuilder, half: number, seed: number, look: LandLook): void {
  for (let hill = 0; hill < HILLS; hill++) {
    const radius = 13 + scatter(hill, 11, seed) * 9;
    const height = radius * (0.34 + scatter(hill, 13, seed) * 0.16);
    const riseAt = (share: number): number => LAND_LEVEL - 0.1 + height * (0.5 + 0.5 * Math.cos(share * Math.PI));
    const [x, z] = around(half, ((hill + scatter(hill, 12, seed)) / HILLS) * Math.PI * 2, 14 + radius + (hill % 3) * 14);
    const slope = Array.from({ length: SLOPES + 1 }, (_, step) => new Vector2((1 - step / SLOPES) * radius, riseAt(1 - step / SLOPES)));
    shape.add(new LatheGeometry(slope, 14), look.hill, { at: [x, 0, z] });
    for (let tree = 0; tree < HILL_OAKS; tree++) {
      const [turn, share] = [tree * 2.4 + hill, Math.sqrt((tree + 0.4) / HILL_OAKS) * 0.72];
      plantOak(shape, [x + Math.cos(turn) * share * radius, riseAt(share) - 0.5, z + Math.sin(turn) * share * radius], 1.1 + scatter(hill, 41 + tree, seed) * 0.9, look);
    }
  }
}

function plantCopses(shape: ShapeBuilder, half: number, seed: number, look: LandLook): void {
  for (let copse = 0; copse < COPSES; copse++) {
    const [x, z] = around(half, ((copse + scatter(copse, 21, seed) * 0.8) / COPSES) * Math.PI * 2, COPSE_FROM + scatter(copse, 22, seed) * 6);
    const oaks = 2 + Math.floor(scatter(copse, 23, seed) * 4);
    for (let tree = 0; tree < oaks; tree++) {
      const [turn, away] = [tree * 2.4 + copse, tree * 0.95];
      plantOak(shape, [x + Math.cos(turn) * away, 0, z + Math.sin(turn) * away], 1.2 + scatter(copse, 31 + tree, seed) * 0.7, look);
    }
  }
}

function sinkInMist(geometry: BufferGeometry, half: number, mist: Color): void {
  const places = geometry.getAttribute('position');
  const colors = geometry.getAttribute('color');
  const color = new Color();
  for (let index = 0; index < places.count; index++) {
    const out = Math.max(Math.abs(places.getX(index)), Math.abs(places.getZ(index))) - half;
    const far = Math.min(1, Math.max(0, (out - MIST.from) / (MIST.to - MIST.from)));
    const clear = Math.min(1, Math.max(0, places.getY(index) / MIST.top)) * MIST.clears;
    color.fromBufferAttribute(colors, index).lerp(mist, far * (1 - clear)).toArray(colors.array, index * 3);
  }
}

export class Land {
  readonly mesh: Mesh<BufferGeometry, Material>;

  constructor(half: number, seed: number, look: LandLook, material: Material) {
    const shape = new ShapeBuilder();
    layFields(shape, half, seed, look.fields);
    raiseHills(shape, half, seed, look);
    plantCopses(shape, half, seed, look);
    const geometry = shape.build();
    sinkInMist(geometry, half, new Color(look.mist));
    this.mesh = new Mesh(geometry, material);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
  }
}
