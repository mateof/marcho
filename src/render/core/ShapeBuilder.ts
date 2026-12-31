import {
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Float32BufferAttribute,
  Matrix4,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Triple = readonly [x: number, y: number, z: number];

export interface PlaceOptions {
  at?: Triple;
  turn?: Triple;
  scale?: Triple;
  glow?: number;
}

export interface Shading {
  floor: number;
  reach: number;
}

const UP = new Vector3(0, 1, 0);
const DUSK = new Color(0x3a2a63);

function chamferedBox([width, height, depth]: Triple, chamfer: number): BufferGeometry {
  const [w, h, d] = [width / 2, height / 2, depth / 2];
  const c = Math.min(chamfer, w, d, height);
  const ring = (x: number, z: number, y: number): Vector3[] =>
    [[x, z], [x, -z], [-x, -z], [-x, z]].map(([across, along]) => new Vector3(across, y, along));
  const rings = [ring(w, d, -h), ring(w, d, h - c), ring(w - c, d - c, h)];
  const positions: number[] = [];
  const add = (...corners: Vector3[]): void => corners.forEach(({ x, y, z }) => positions.push(x, y, z));
  for (let level = 0; level < 2; level++) {
    for (let side = 0; side < 4; side++) {
      const next = (side + 1) % 4;
      add(rings[level][side], rings[level][next], rings[level + 1][next]);
      add(rings[level][side], rings[level + 1][next], rings[level + 1][side]);
    }
  }
  add(rings[2][0], rings[2][1], rings[2][2]);
  add(rings[2][0], rings[2][2], rings[2][3]);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export class ShapeBuilder {
  private readonly parts: BufferGeometry[] = [];

  get isEmpty(): boolean {
    return this.parts.length === 0;
  }

  add(source: BufferGeometry, color: number, { at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1], glow = 0 }: PlaceOptions = {}): this {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.applyMatrix4(
      new Matrix4().compose(
        new Vector3(...at),
        new Quaternion().setFromEuler(new Euler(...turn)),
        new Vector3(...scale),
      ),
    );
    const count = geometry.getAttribute('position').count;
    const { r, g, b } = new Color(color);
    const colors = new Float32Array(count * 3);
    for (let index = 0; index < count; index++) colors.set([r, g, b], index * 3);
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
    geometry.setAttribute('glow', new Float32BufferAttribute(new Float32Array(count).fill(glow), 1));
    geometry.deleteAttribute('uv');
    this.parts.push(geometry);
    return this;
  }

  placed(at: Triple, turn: number, draw: (part: ShapeBuilder) => void): this {
    const part = new ShapeBuilder();
    draw(part);
    const place = new Matrix4().makeRotationY(turn).setPosition(...at);
    for (const geometry of part.parts) this.parts.push(geometry.applyMatrix4(place));
    return this;
  }

  box(size: Triple, color: number, options?: PlaceOptions, chamfer = 0.06): this {
    return this.add(chamferedBox(size, chamfer), color, options);
  }

  cylinder(top: number, bottom: number, height: number, sides: number, color: number, options?: PlaceOptions): this {
    return this.add(new CylinderGeometry(top, bottom, height, sides), color, options);
  }

  cone(radius: number, height: number, sides: number, color: number, options?: PlaceOptions): this {
    return this.add(new ConeGeometry(radius, height, sides), color, options);
  }

  ball(radius: number, color: number, options?: PlaceOptions, across = 9, up = 6): this {
    return this.add(new SphereGeometry(radius, across, up), color, options);
  }

  dome(radius: number, color: number, options?: PlaceOptions, across = 7, up = 4): this {
    return this.add(new SphereGeometry(radius, across, up, 0, Math.PI * 2, 0, Math.PI * 0.62), color, options);
  }

  panel(width: number, height: number, color: number, options?: PlaceOptions): this {
    return this.add(new PlaneGeometry(width, height), color, options);
  }

  ring(radius: number, thickness: number, color: number, options?: PlaceOptions, around = 16, across = 6): this {
    return this.add(new TorusGeometry(radius, thickness, across, around), color, options);
  }

  rod(from: Triple, to: Triple, radius: number, sides: number, color: number, glow = 0): this {
    const start = new Vector3(...from);
    const direction = new Vector3(...to).sub(start);
    const length = direction.length();
    const geometry = new CylinderGeometry(radius, radius, length, sides);
    geometry.applyQuaternion(new Quaternion().setFromUnitVectors(UP, direction.clone().normalize()));
    return this.add(geometry, color, { at: start.addScaledVector(direction, 0.5).toArray(), glow });
  }

  roof([width, height, length]: Triple, color: number, options: PlaceOptions = {}): this {
    const [w, l] = [width / 2, length / 2];
    const corner = (x: number, y: number, z: number): Triple => [x, y, z];
    const [a, b, c, d] = [corner(-w, 0, l), corner(w, 0, l), corner(w, 0, -l), corner(-w, 0, -l)];
    const [front, back] = [corner(0, height, l), corner(0, height, -l)];
    const faces = [a, b, front, c, d, back, b, c, back, b, back, front, d, a, front, d, front, back];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(faces.flat(), 3));
    geometry.computeVertexNormals();
    return this.add(geometry, color, options);
  }

  build(shading: Shading | null = null): BufferGeometry {
    const merged = mergeGeometries(this.parts, false);
    if (!merged) throw new Error('The parts of the shape do not share the same attributes');
    this.parts.forEach((part) => part.dispose());
    if (!shading) return merged;
    const positions = merged.getAttribute('position');
    const colors = merged.getAttribute('color');
    const color = new Color();
    for (let index = 0; index < positions.count; index++) {
      const height = Math.min(1, Math.max(0, positions.getY(index) / shading.reach));
      const dark = (1 - height) * (1 - shading.floor);
      color.fromBufferAttribute(colors, index);
      color.lerp(color.clone().multiply(DUSK), dark);
      colors.setXYZ(index, color.r, color.g, color.b);
    }
    return merged;
  }
}
