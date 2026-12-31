import { BufferAttribute, BufferGeometry, Color, Matrix4, Vector3 } from 'three';
import { curveThrough, cutsFor, throughKnots } from './curves';
import type { Point } from './rig';

export type Weights = readonly (readonly [bone: string, weight: number])[];
export type Skin = string | ((point: Vector3) => Weights);

export interface Spot {
  u: number;
  v: number;
  x: number;
  y: number;
  z: number;
}

export type Paint = number | ((spot: Spot) => Color);
export type Detail = 'race' | 'close';
export type Relief = 'smooth' | 'knots' | 'flat';
export type Surface = (u: number, v: number) => Vector3;

export interface Finish {
  color: Paint;
  bone: Skin;
  glow?: number;
  shade?: number;
  print?: (u: number, v: number) => readonly [number, number];
  place?: Matrix4;
  morphs?: Partial<Record<string, Surface>>;
}

export interface GridSpec extends Finish {
  columns: number;
  rows: number;
  at: Surface;
  relief?: Relief;
  leastCuts?: number;
}

export interface Station {
  at: Point;
  x: number;
  z: number;
  square?: number;
}

export interface LoftSpec extends Finish {
  sides: number;
  stations: readonly Station[];
  front?: Point;
  turn?: number;
}

export interface SculptData {
  positions: number[];
  normals: number[];
  colors: number[];
  uvs: number[];
  glows: number[];
  skins: Weights[];
  indices: number[];
  morphs: Map<string, Map<number, Point>>;
}

const BLANK: readonly [number, number] = [0.02, 0.02];
const SHADOW = new Color(0x4a3a72);
const NOTHING = 1e-9;
const FLAT = 1e-7;

const key = (point: Vector3): string => `${Math.round(point.x * 20000)}:${Math.round(point.y * 20000)}:${Math.round(point.z * 20000)}`;

const paintOf = (paint: Paint, spot: Spot): Color => (typeof paint === 'number' ? new Color(paint) : paint(spot).clone());

export const point = ([x, y, z]: Point): Vector3 => new Vector3(x, y, z);

function crossSection(angle: number, square: number): [number, number] {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  if (square === 2) return [cos, sin];
  const power = 2 / square;
  return [Math.sign(cos) * Math.abs(cos) ** power, Math.sign(sin) * Math.abs(sin) ** power];
}

export function loftSurface(stations: readonly Station[], front: Point = [0, 0, 1], turn = 0, curved = false): Surface {
  const centers = stations.map(({ at }) => point(at));
  const frames = centers.map((center, index) => {
    const before = centers[Math.max(index - 1, 0)];
    const after = centers[Math.min(index + 1, centers.length - 1)];
    const along = after.clone().sub(before);
    if (along.lengthSq() < NOTHING) along.set(0, 1, 0);
    along.normalize();
    const side = along.clone().cross(point(front)).normalize();
    return { center, side, front: side.clone().cross(along).normalize() };
  });
  return (u, v) => {
    const ring = (at: number): Vector3 => {
      const { x, z, square = 2 } = stations[at];
      const { center, side, front: ahead } = frames[at];
      const [cos, sin] = crossSection(u * Math.PI * 2 + turn, square);
      return center.clone().addScaledVector(side, cos * x).addScaledVector(ahead, sin * z);
    };
    const position = v * (stations.length - 1);
    if (curved) return curveThrough(stations.map((_, at) => ring(at)), position);
    const index = Math.min(Math.floor(position), stations.length - 2);
    const share = position - index;
    return share === 0 ? ring(index) : ring(index).lerp(ring(index + 1), share);
  };
}

export class Sculpt {
  readonly data: SculptData = {
    positions: [],
    normals: [],
    colors: [],
    uvs: [],
    glows: [],
    skins: [],
    indices: [],
    morphs: new Map(),
  };

  constructor(readonly detail: Detail = 'race') {}

  get curved(): boolean {
    return this.detail === 'close';
  }

  get triangles(): number {
    return this.data.indices.length / 3;
  }

  private refined(spec: GridSpec): GridSpec {
    const { columns, rows, relief = 'smooth' } = spec;
    if (!this.curved || relief === 'flat') return spec;
    const drawn = (surface: Surface): Surface => (relief === 'knots' ? throughKnots(surface, columns, rows) : surface);
    const at = drawn(spec.at);
    const morphs = Object.fromEntries(Object.entries(spec.morphs ?? {}).map(([name, surface]) => [name, surface && drawn(surface)]));
    const [across, along] = cutsFor([at, ...Object.values(morphs).filter((surface) => surface !== undefined)], columns, rows);
    return { ...spec, at, morphs, columns: columns * Math.max(across, spec.leastCuts ?? 1), rows: rows * along };
  }

  grid(wanted: GridSpec): this {
    const spec = this.refined(wanted);
    const { columns, rows, at, place, morphs = {}, print, glow = 0, shade = 1 } = spec;
    const { data } = this;
    const first = data.positions.length / 3;
    const moved = (surface: Surface, u: number, v: number): Vector3 => {
      const found = surface(u, v);
      return place ? found.applyMatrix4(place) : found;
    };
    const points: Vector3[] = [];
    const spots: [number, number][] = [];
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const spot: [number, number] = [column / columns, row / rows];
        spots.push(spot);
        points.push(moved(at, ...spot));
      }
    }
    const faces: [number, number, number][] = [];
    const add = (a: number, b: number, c: number): void => {
      const area = points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[a]));
      const grown = Object.values(morphs).some((surface) => {
        if (!surface) return false;
        const [p, q, r] = [a, b, c].map((index) => moved(surface, ...spots[index]));
        return q.sub(p).cross(r.sub(p)).lengthSq() > NOTHING * NOTHING;
      });
      if (area.lengthSq() > NOTHING * NOTHING || grown) faces.push([a, b, c]);
    };
    const width = columns + 1;
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const corner = row * width + column;
        add(corner, corner + width, corner + 1);
        add(corner + 1, corner + width, corner + width + 1);
      }
    }
    const shown = Object.values(morphs).find((surface) => surface && this.isHidden(points)) as Surface | undefined;
    const shaped = shown ? spots.map((spot) => moved(shown, ...spot)) : points;
    const smooth = new Map<string, Vector3>();
    for (const face of faces) {
      const [a, b, c] = face.map((index) => shaped[index]);
      const normal = b.clone().sub(a).cross(c.clone().sub(a));
      for (const corner of [a, b, c]) {
        const total = smooth.get(key(corner));
        if (total) total.add(normal);
        else smooth.set(key(corner), normal.clone());
      }
    }
    points.forEach((where, index) => {
      const [u, v] = spots[index];
      const shape = shaped[index];
      const total = smooth.get(key(shape));
      const normal = total && total.lengthSq() > FLAT * FLAT ? total.clone().normalize() : new Vector3(0, 0, 1);
      const color = paintOf(spec.color, { u, v, x: shape.x, y: shape.y, z: shape.z });
      const low = Math.max(0, 0.35 - normal.y * 0.65) * 0.42 * shade;
      color.lerp(color.clone().multiply(SHADOW), low);
      data.positions.push(where.x, where.y, where.z);
      data.normals.push(normal.x, normal.y, normal.z);
      data.colors.push(color.r, color.g, color.b);
      data.uvs.push(...(print ? print(u, v) : BLANK));
      data.glows.push(glow);
      data.skins.push(typeof spec.bone === 'string' ? [[spec.bone, 1]] : spec.bone(shape));
    });
    for (const [name, surface] of Object.entries(morphs)) {
      if (!surface) continue;
      const deltas = data.morphs.get(name) ?? new Map<number, Point>();
      data.morphs.set(name, deltas);
      points.forEach((where, index) => {
        const { x, y, z } = moved(surface, ...spots[index]).sub(where);
        if (Math.abs(x) + Math.abs(y) + Math.abs(z) > 1e-7) deltas.set(first + index, [x, y, z]);
      });
    }
    for (const face of faces) data.indices.push(...face.map((index) => first + index));
    return this;
  }

  private isHidden(points: readonly Vector3[]): boolean {
    return points.every((other) => other.distanceToSquared(points[0]) < NOTHING);
  }

  loft({ sides, stations, front, turn, ...finish }: LoftSpec): this {
    return this.grid({ ...finish, columns: sides, rows: stations.length - 1, at: loftSurface(stations, front, turn, this.curved) });
  }

  blob(center: Point, size: Point, columns: number, rows: number, finish: Finish): this {
    return this.grid({
      ...finish,
      columns,
      rows,
      at: (u, v) => {
        const turn = u * Math.PI * 2;
        const rise = (v - 0.5) * Math.PI;
        const ring = v === 0 || v === 1 ? 0 : Math.cos(rise);
        return new Vector3(
          center[0] + Math.cos(turn) * ring * size[0],
          center[1] + Math.sin(rise) * size[1],
          center[2] + Math.sin(turn) * ring * size[2],
        );
      },
    });
  }

  box(center: Point, size: Point, finish: Finish): this {
    const [w, h, d] = size.map((side) => side / 2);
    const corner = Math.PI / 4;
    const reach = Math.SQRT2;
    const stations: Station[] = [
      { at: [center[0], center[1] - h, center[2]], x: 0, z: 0 },
      { at: [center[0], center[1] - h, center[2]], x: w * reach, z: d * reach },
      { at: [center[0], center[1] + h, center[2]], x: w * reach, z: d * reach },
      { at: [center[0], center[1] + h, center[2]], x: 0, z: 0 },
    ];
    return this.grid({
      ...finish,
      columns: 4,
      rows: 3,
      relief: 'flat',
      at: (u, v) => {
        const { at, x, z } = stations[Math.round(v * 3)];
        const angle = u * Math.PI * 2 + corner;
        return new Vector3(at[0] + Math.cos(angle) * x, at[1], at[2] + Math.sin(angle) * z);
      },
    });
  }

  hidden(morph: string, inside: Point, shape: (piece: Sculpt) => void): this {
    const piece = new Sculpt(this.detail);
    shape(piece);
    const { positions, morphs } = piece.data;
    const deltas = new Map<number, Point>();
    for (let index = 0; index < positions.length / 3; index++) {
      const [x, y, z] = [0, 1, 2].map((axis) => positions[index * 3 + axis] - inside[axis]);
      deltas.set(index, [x, y, z]);
      inside.forEach((value, axis) => {
        positions[index * 3 + axis] = value;
      });
    }
    morphs.set(morph, deltas);
    return this.merge(piece);
  }

  moved(morph: string, move: (point: Point) => Point, shape: (piece: Sculpt) => void): this {
    const piece = new Sculpt(this.detail);
    shape(piece);
    const { positions, morphs } = piece.data;
    const deltas = new Map<number, Point>();
    for (let index = 0; index < positions.length / 3; index++) {
      const from: Point = [positions[index * 3], positions[index * 3 + 1], positions[index * 3 + 2]];
      const to = move(from);
      deltas.set(index, [to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
    }
    morphs.set(morph, deltas);
    return this.merge(piece);
  }

  vanishing(morph: string, inside: Point, shape: (piece: Sculpt) => void): this {
    const piece = new Sculpt(this.detail);
    shape(piece);
    const { positions, morphs } = piece.data;
    const deltas = new Map<number, Point>();
    for (let index = 0; index < positions.length / 3; index++) {
      const [x, y, z] = [0, 1, 2].map((axis) => inside[axis] - positions[index * 3 + axis]);
      deltas.set(index, [x, y, z]);
    }
    morphs.set(morph, deltas);
    return this.merge(piece);
  }

  scaled(size: number, around: Point, to: Point): this {
    const { positions, morphs } = this.data;
    for (let index = 0; index < positions.length; index++) positions[index] = (positions[index] - around[index % 3]) * size + to[index % 3];
    for (const deltas of morphs.values()) for (const [index, [x, y, z]] of deltas) deltas.set(index, [x * size, y * size, z * size]);
    return this;
  }

  merge({ data: other }: Sculpt): this {
    const { data } = this;
    const first = data.positions.length / 3;
    for (const list of ['positions', 'normals', 'colors', 'uvs', 'glows'] as const) {
      for (const value of other[list]) data[list].push(value);
    }
    data.skins.push(...other.skins);
    for (const index of other.indices) data.indices.push(first + index);
    for (const [name, deltas] of other.morphs) {
      const mine = data.morphs.get(name) ?? new Map<number, Point>();
      data.morphs.set(name, mine);
      for (const [index, delta] of deltas) mine.set(first + index, delta);
    }
    return this;
  }

  build(bones: readonly string[], morphs: readonly string[]): BufferGeometry {
    const { data } = this;
    const count = data.positions.length / 3;
    const geometry = new BufferGeometry();
    const attribute = (name: string, values: number[], size: number): void => {
      geometry.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
    };
    attribute('position', data.positions, 3);
    attribute('normal', data.normals, 3);
    attribute('color', data.colors, 3);
    attribute('uv', data.uvs, 2);
    attribute('glow', data.glows, 1);
    const bone = new Uint16Array(count * 4);
    const share = new Float32Array(count * 4);
    data.skins.forEach((weights, index) => {
      const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
      weights.forEach(([name, weight], slot) => {
        const found = bones.indexOf(name);
        if (found < 0) throw new Error(`The skeleton has no bone called ${name}`);
        bone[index * 4 + slot] = found;
        share[index * 4 + slot] = weight / total;
      });
    });
    geometry.setAttribute('skinIndex', new BufferAttribute(bone, 4));
    geometry.setAttribute('skinWeight', new BufferAttribute(share, 4));
    geometry.setIndex(data.indices);
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = morphs.map((name) => {
      const values = new Float32Array(count * 3);
      for (const [index, delta] of data.morphs.get(name) ?? []) values.set(delta, index * 3);
      return new BufferAttribute(values, 3);
    });
    return geometry;
  }
}
