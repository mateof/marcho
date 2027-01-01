import { type InstancedMesh, Matrix4, Vector3 } from 'three';
import { expect, it, vi } from 'vitest';
import { Vision } from '../../src/render/core/Vision';
import { createToyMaterial } from '../../src/render/core/toyMaterial';
import { Particles } from '../../src/render/effects/Particles';
import { Turbos } from '../../src/render/maze/Turbos';
import { generateLevel } from '../../src/sim/maze/generate';
import type { MatchState } from '../../src/sim/types';
import { startAt } from '../support/arena';

const UP = new Vector3(0, 1, 0);

function stage(map: 'porto' | 'redes' = 'redes'): { turbos: Turbos; state: MatchState; puffs: ReturnType<typeof vi.spyOn>; play: (seconds: number) => void } {
  const level = generateLevel('easy', 3, 0, map);
  const state = startAt(level, 2);
  const particles = new Particles(createToyMaterial());
  const puffs = vi.spyOn(particles, 'burst');
  const turbos = new Turbos(level, 2, createToyMaterial(), new Vision(), particles, () => 0.5);
  const play = (seconds: number): void => {
    for (let frame = 0; frame < seconds * 30; frame++) turbos.update(state, state.players.map(({ x, z }) => ({ x, z, height: 0 })), frame / 30, 1 / 30);
  };
  return { turbos, state, puffs, play };
}

function potAt(mesh: InstancedMesh, index: number): { y: number; upright: number } {
  const matrix = new Matrix4();
  mesh.getMatrixAt(index, matrix);
  return { y: new Vector3().setFromMatrixPosition(matrix).y, upright: UP.clone().transformDirection(matrix).y };
}

it('stands every pot on the ground of its place and lays on its side the one you have drunk', () => {
  const { turbos, state, play } = stage();
  play(1);
  expect(turbos.mesh.count).toBe(8);
  expect(potAt(turbos.mesh, 0).y).toBeCloseTo(0.5);
  expect(potAt(turbos.mesh, 0).upright).toBeGreaterThan(0.95);
  state.players[0].sips = [{ turbo: 0, readyAt: 900 }];
  state.players[1].sips = [{ turbo: 1, readyAt: 900 }];
  play(2);
  expect(potAt(turbos.mesh, 0).upright).toBeLessThan(0.4);
  expect(potAt(turbos.mesh, 1).upright).toBeGreaterThan(0.95);
  turbos.dispose();
});

it('leaves a trail behind whoever is in a rush, and neither steam nor trail when the movement is reduced', () => {
  const { turbos, state, puffs, play } = stage();
  for (const { sips } of state.players) sips.push(...Array.from({ length: 8 }, (_, turbo) => ({ turbo, readyAt: 900 })));
  play(1);
  expect(puffs).not.toHaveBeenCalled();
  Object.assign(state.players[1], { vx: 0.1 });
  state.players[1].effects.rush = 60;
  play(1);
  expect(puffs.mock.calls.length).toBeGreaterThan(5);
  puffs.mockClear();
  turbos.isStill = true;
  state.players[0].sips = [];
  play(1);
  expect(puffs).not.toHaveBeenCalled();
  turbos.dispose();
});

it('draws nothing where there are none', () => {
  const { turbos, play } = stage('porto');
  play(0.2);
  expect(turbos.mesh.visible).toBe(false);
  turbos.dispose();
});
