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
