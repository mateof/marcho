import { expect, it } from 'vitest';
import { laneOf, ThreadTrail } from '../../src/render/actors/threadPieces';
import { edgeSpot } from '../../src/render/effects/EdgeMarks';
import { landmarkRow } from '../../src/render/maze/landmarks';

it('lays one strand for each stretch and braids it on the way back', () => {
  const trail = new ThreadTrail(5, 0.2);
  const thread = [12];
  for (const cell of [13, 14, 13, 12]) {
    thread.push(cell);
    trail.follow(thread);
  }
  trail.follow([...thread, 11]);
  expect(trail.strands.map(({ plies }) => plies)).toEqual([2, 2]);
});

it('does not draw a strand across the walls when a player is reeled in', () => {
  const trail = new ThreadTrail(5, 0);
  trail.follow([12, 13, 14, 0, 1, 2]);
  expect(trail.strands).toHaveLength(3);
});

it('gives each player a lane of their own', () => {
  expect(new Set([0, 1, 2, 3].map(laneOf)).size).toBe(4);
});

it('points to what is outside the circle and stays quiet about what is inside', () => {
  expect(edgeSpot({ x: 0, z: 0 }, 10, { x: 3, z: 4 })).toBeNull();
  const spot = edgeSpot({ x: 1, z: 1 }, 10, { x: 1, z: 41 });
  expect(spot).toMatchObject({ x: 1, turnX: 0, turnZ: 1 });
  expect(spot!.z).toBeLessThan(11);
});

it('keeps the landmarks away from the way out and from each other', () => {
  const widths = [4, 6, 3];
  const row = landmarkRow(widths, 40, 8);
  expect(row.length).toBeGreaterThan(6);
  row.forEach(({ index, along }, place) => {
    expect(Math.abs(along - 8) - widths[index] / 2).toBeGreaterThanOrEqual(4.5);
    const next = row[place + 1];
    if (next) expect(next.along - widths[next.index] / 2).toBeGreaterThan(along + widths[index] / 2);
  });
});
