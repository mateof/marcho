import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { ShapeBuilder } from '../core/ShapeBuilder';

export type Point = readonly [z: number, y: number];
export type Corner = readonly [x: number, y: number, z: number];

export function faces(quads: readonly (readonly [Corner, Corner, Corner, Corner])[]): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(quads.flatMap(([a, b, c, d]) => [a, b, c, a, c, d].flat()), 3));
  geometry.computeVertexNormals();
  return geometry;
}

const lifted = ([z, y]: Point): readonly [number, number] => [y, z];

export function strip(outline: readonly Point[], from: number, to: number): BufferGeometry {
  return faces(outline.slice(1).map(([z, y], index) => [[from, ...lifted(outline[index])], [to, ...lifted(outline[index])], [to, y, z], [from, y, z]]));
}

export function side(outline: readonly Point[], x: number): BufferGeometry {
  const positions: number[] = [];
  for (let index = 1; index < outline.length - 1; index++) {
    const corners = [outline[0], outline[index], outline[index + 1]];
    for (const [z, y] of x < 0 ? corners : corners.reverse()) positions.push(x, y, z);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function crate(shape: ShapeBuilder, [width, height, depth]: Corner, color: number, [x, y, z]: Corner, glow = 0): void {
  const [w, h, d] = [width / 2, height / 2, depth / 2];
  shape.add(
    faces([
      [[-w, -h, d], [w, -h, d], [w, h, d], [-w, h, d]],
      [[-w, h, d], [w, h, d], [w, h, -d], [-w, h, -d]],
      [[w, -h, d], [w, -h, -d], [w, h, -d], [w, h, d]],
      [[-w, -h, -d], [-w, -h, d], [-w, h, d], [-w, h, -d]],
    ]),
    color,
    { at: [x, y, z], glow },
  );
}
