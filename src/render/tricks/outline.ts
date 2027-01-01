import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../core/palette';
import { ShapeBuilder } from '../core/ShapeBuilder';

export type Draw = (shape: ShapeBuilder) => unknown;

const INK = new Color(PALETTE.ink);

const spotKey = ({ x, y, z }: Vector3): string => [x, y, z].map((value) => Math.round(value * 2000)).join(':');

function picked(shape: BufferGeometry, corners: readonly number[]): BufferGeometry {
  const kept = new BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(shape.attributes)) {
    const values = new Float32Array(corners.length * itemSize);
    corners.forEach((corner, at) => values.set(array.slice(corner * itemSize, (corner + 1) * itemSize), at * itemSize));
    kept.setAttribute(name, new BufferAttribute(values, itemSize));
  }
  return kept;
}

function withoutEmptyFaces(shape: BufferGeometry): BufferGeometry {
  const places = shape.getAttribute('position');
  const cornerAt = (index: number): Vector3 => new Vector3().fromBufferAttribute(places, index);
  const corners = Array.from({ length: places.count }, (_, index) => index).filter((index) => {
    const first = index - (index % 3);
    const [a, b, c] = [cornerAt(first), cornerAt(first + 1), cornerAt(first + 2)];
    return b.sub(a).cross(c.sub(a)).length() > 1e-7;
  });
  const full = picked(shape, corners);
  shape.dispose();
  return full;
}

export function drawn(draw: Draw): BufferGeometry {
  const shape = new ShapeBuilder();
  draw(shape);
  return withoutEmptyFaces(shape.build());
}

function inkHull(source: BufferGeometry, thickness: number): BufferGeometry {
  const places = source.getAttribute('position');
  const corners = Array.from({ length: places.count }, (_, index) => new Vector3().fromBufferAttribute(places, index));
  const outwards = new Map<string, Vector3>();
  for (let face = 0; face < corners.length; face += 3) {
    const [a, b, c] = corners.slice(face, face + 3);
    const normal = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    for (const corner of [a, b, c]) outwards.set(spotKey(corner), (outwards.get(spotKey(corner)) ?? new Vector3()).add(normal));
  }
  const positions = new Float32Array(places.count * 3);
  const normals = new Float32Array(places.count * 3);
  const colors = new Float32Array(places.count * 3);
  corners.forEach((corner, index) => {
    const outward = outwards.get(spotKey(corner))!.clone().normalize();
    const at = index % 3 === 0 ? index : index % 3 === 1 ? index + 1 : index - 1;
    corner.clone().addScaledVector(outward, thickness).toArray(positions, at * 3);
    outward.toArray(normals, at * 3);
    INK.toArray(colors, index * 3);
  });
  const hull = new BufferGeometry();
  hull.setAttribute('position', new BufferAttribute(positions, 3));
  hull.setAttribute('normal', new BufferAttribute(normals, 3));
  hull.setAttribute('color', new BufferAttribute(colors, 3));
  hull.setAttribute('glow', new BufferAttribute(new Float32Array(places.count), 1));
  return hull;
}

export function outlined(body: Draw, details: Draw | null = null, thickness = 0.05): BufferGeometry {
  const parts = [drawn(body)];
  const hull = inkHull(parts[0], thickness);
  if (details) parts.push(drawn(details));
  const whole = mergeGeometries([...parts, hull], false);
  if (!whole) throw new Error('The outline does not fit its shape');
  whole.userData.hullFrom = whole.getAttribute('position').count - hull.getAttribute('position').count;
  [...parts, hull].forEach((part) => part.dispose());
  return whole;
}

export function withoutHull(shape: BufferGeometry): BufferGeometry {
  const { hullFrom } = shape.userData as { hullFrom?: number };
  if (hullFrom === undefined) return shape;
  return picked(shape, Array.from({ length: hullFrom }, (_, corner) => corner));
}
