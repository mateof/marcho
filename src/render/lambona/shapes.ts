import { BoxGeometry, type BufferGeometry, LatheGeometry, SphereGeometry, Vector2, Vector3 } from 'three';
import { PALETTE } from '../core/palette';
import { ShapeBuilder } from '../core/ShapeBuilder';

const FEATHERS = 0xfffaf0;
const BEAK = 0xf0a13c;
const NAPKIN = 0xe8452f;
const FRONT = Math.PI / 2;

export const SHOULDER = new Vector3(0.36, 0.1, -0.04);

function warped(source: BufferGeometry, move: (point: Vector3) => Vector3): BufferGeometry {
  const places = source.getAttribute('position');
  const point = new Vector3();
  for (let index = 0; index < places.count; index++) places.setXYZ(index, ...move(point.fromBufferAttribute(places, index)).toArray());
  source.computeVertexNormals();
  return source;
}

const bib = (radius: number, wide: number, from: number, to: number): BufferGeometry => new SphereGeometry(radius, 4, 3, FRONT - wide / 2, wide, from, to - from);

export function lambona(): BufferGeometry {
  const shape = new ShapeBuilder();
  shape.ball(0.46, FEATHERS, { scale: [1, 0.94, 1.08] }, 8, 6);
  shape.ball(0.33, FEATHERS, { at: [0, 0.5, 0.2] }, 7, 5);
  shape.add(bib(0.5, 1.9, 0.72, 1.85), NAPKIN, { scale: [1, 0.94, 1.08] });
  shape.add(bib(0.515, 1.4, 0.86, 1.65), PALETTE.cal, { scale: [1, 0.94, 1.08] });
  shape.cone(0.1, 0.3, 5, BEAK, { at: [0, 0.44, 0.6], turn: [Math.PI / 2, 0, 0], scale: [1.25, 1, 0.8] });
  shape.box([0.16, 0.12, 0.42], PALETTE.ink, { at: [0, 0.02, -0.6], turn: [0.35, 0, 0] }, 0.03);
  for (const side of [-1, 1]) {
    shape.ball(0.12, 0xffffff, { at: [side * 0.14, 0.62, 0.42], glow: 0.3 }, 5, 4);
    shape.ball(0.075, PALETTE.ink, { at: [side * 0.125, 0.645, 0.505] }, 4, 3);
    shape.box([0.15, 0.035, 0.04], PALETTE.ink, { at: [side * 0.17, 0.82, 0.38], turn: [-0.4, 0, side * -0.45] }, 0.01);
    shape.box([0.14, 0.05, 0.2], BEAK, { at: [side * 0.18, -0.42, 0.2], turn: [0.5, 0, 0] }, 0.02);
  }
  return shape.build();
}

export function panel(): BufferGeometry {
  const chord = (x: number): number => 1 - Math.max(0, x - 0.35) * 0.75;
  const shaped = (from: number, to: number, thick: number, cuts: number): BufferGeometry =>
    warped(new BoxGeometry(to - from, thick, 0.64, cuts, 1, 1).translate((from + to) / 2, 0, 0), (point) => point.setZ(point.z * chord(point.x)).setY(point.y + Math.sin(point.x * Math.PI) * 0.09));
  return new ShapeBuilder().add(shaped(0, 0.8, 0.07, 2), 0xffffff).add(shaped(0.8, 1, 0.075, 1), PALETTE.ink).build();
}

export function dollop(): BufferGeometry {
  const lumpy = (points: readonly (readonly [out: number, up: number])[]): BufferGeometry =>
    warped(new LatheGeometry(points.map(([out, up]) => new Vector2(out, up)), 10), (point) => {
      const turn = Math.atan2(point.z, point.x);
      const lump = 1 + Math.sin(turn * 3 + 0.6) * 0.13 + Math.sin(turn * 5) * 0.06;
      return point.set(point.x * lump, point.y, point.z * lump);
    });
  return new ShapeBuilder()
    .add(lumpy([[1.26, -0.12], [1.22, 0.06], [0.95, 0.1]]), PALETTE.ink)
    .add(lumpy([[1, 0.06], [0.82, 0.3], [0, 0.42]]), PALETTE.cal, { glow: 0.25 })
    .build();
}
