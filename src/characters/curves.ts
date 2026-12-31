import { Vector3 } from 'three';
import { clamp, smooth } from './math';
import type { Surface } from './Sculpt';

const TINY = 1e-6;
const FLATNESS = 0.0062;
const MOST_CUTS = 3;

function heading(before: Vector3, from: Vector3, to: Vector3, after: Vector3, atEnd: boolean): Vector3 {
  const own = to.clone().sub(from);
  const other = atEnd ? after.clone().sub(to) : from.clone().sub(before);
  const length = own.length();
  const beside = other.length();
  if (length < TINY || beside < TINY) return own;
  own.divideScalar(length);
  other.divideScalar(beside);
  const softness = smooth(0.35, 0.7, own.dot(other));
  const shared = own.clone().multiplyScalar(beside).addScaledVector(other, length).divideScalar(length + beside);
  return own.lerp(shared, softness).multiplyScalar(length);
}

export function curveThrough(points: readonly Vector3[], position: number): Vector3 {
  const last = points.length - 1;
  const index = clamp(Math.floor(position), 0, last - 1);
  const share = position - index;
  const [from, to] = [points[index], points[index + 1]];
  if (share === 0) return from.clone();
  const leaving = heading(points[Math.max(0, index - 1)], from, to, to, false);
  const arriving = heading(from, from, to, points[Math.min(last, index + 2)], true);
  const [two, three] = [share * share, share ** 3];
  return new Vector3()
    .addScaledVector(from, 2 * three - 3 * two + 1)
    .addScaledVector(leaving, three - 2 * two + share)
    .addScaledVector(to, 3 * two - 2 * three)
    .addScaledVector(arriving, three - two);
}

export function throughKnots(surface: Surface, columns: number, rows: number): Surface {
  const knots = Array.from({ length: rows + 1 }, (_, row) => Array.from({ length: columns + 1 }, (_unused, column) => surface(column / columns, row / rows)));
  return (u, v) => curveThrough(knots.map((row) => curveThrough(row, u * columns)), v * rows);
}

export function cutsFor(surfaces: readonly Surface[], columns: number, rows: number): [number, number] {
  let across = 0;
  let along = 0;
  for (const surface of surfaces) {
    const sag = (from: readonly [number, number], to: readonly [number, number]): number =>
      surface(...from).add(surface(...to)).multiplyScalar(0.5).distanceTo(surface((from[0] + to[0]) / 2, (from[1] + to[1]) / 2));
    for (let row = 0; row <= rows; row++) {
      for (let column = 0; column <= columns; column++) {
        const here = [column / columns, row / rows] as const;
        if (column < columns) across = Math.max(across, sag(here, [(column + 1) / columns, here[1]]));
        if (row < rows) along = Math.max(along, sag(here, [here[0], (row + 1) / rows]));
      }
    }
  }
  const cuts = (sag: number): number => clamp(Math.ceil(Math.sqrt(sag / FLATNESS)), 1, MOST_CUTS);
  return [cuts(across), cuts(along)];
}
