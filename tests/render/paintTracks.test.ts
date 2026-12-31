import { Matrix4, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { PaintTracks } from '../../src/render/effects/PaintTracks';
import type { MatchState } from '../../src/sim/types';

const walk = (tracks: PaintTracks, from: number, metres: number, sinkTicks: number, height = 0, since = 0): void => {
  const state = { players: [{ sinkTicks }] } as unknown as MatchState;
  for (let step = 0; step <= metres * 10; step++) tracks.update(state, [{ x: from + step / 10, z: 0, height }], since + step / 60);
};
const sizeOf = (tracks: PaintTracks, index: number): number => {
  const matrix = new Matrix4();
  tracks.mesh.getMatrixAt(index, matrix);
  return new Vector3().setFromMatrixScale(matrix).z;
};

it('leaves a few coloured footprints after wet paint, smaller and smaller, and none before it', () => {
  const tracks = new PaintTracks(1);
  walk(tracks, 0, 6, 0);
  expect(tracks.mesh.count).toBe(0);
  walk(tracks, 6, 1, 5);
  walk(tracks, 7, 20, 0);
  expect(tracks.mesh.count).toBeGreaterThan(8);
  expect(tracks.mesh.count).toBeLessThan(12);
  expect(sizeOf(tracks, tracks.mesh.count - 1)).toBeLessThan(sizeOf(tracks, 0));
  tracks.dispose();
});

it('has its colours ready before the race, so that the first footprint stops nothing', () => {
  const tracks = new PaintTracks(1);
  const colours = tracks.mesh.instanceColor;
  expect(colours).not.toBeNull();
  expect(new Set(Array.from({ length: 3 }, (_, index) => [colours!.getX(index), colours!.getY(index), colours!.getZ(index)].join())).size).toBe(3);
  walk(tracks, 0, 6, 5);
  expect(tracks.mesh.count).toBeGreaterThan(3);
  expect(tracks.mesh.instanceColor).toBe(colours);
  tracks.dispose();
});

it('leaves none in the air, and they dry out', () => {
  const tracks = new PaintTracks(1);
  walk(tracks, 0, 1, 5);
  const { count } = tracks.mesh;
  walk(tracks, 1, 8, 0, 1);
  expect(tracks.mesh.count).toBe(count);
  walk(tracks, 9, 0, 0, 0, 60);
  expect(sizeOf(tracks, 0)).toBe(0);
  tracks.dispose();
});
