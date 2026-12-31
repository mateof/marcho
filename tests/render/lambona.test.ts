import { type BufferGeometry, InstancedBufferGeometry, InstancedMesh, MeshBasicMaterial, type Mesh, PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../../src/characters/cast';
import { PERSON_IDS } from '../../src/characters/people';
import { Vision } from '../../src/render/core/Vision';
import { flightOf, gullSide } from '../../src/render/lambona/flight';
import { Lambonas } from '../../src/render/lambona/Lambonas';
import { Mess } from '../../src/render/lambona/Mess';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { GULLS } from '../../src/sim/tuning';
import type { Gull } from '../../src/sim/types';

const level = generateLevel('normal', 3);
const PHASES = { following: GULLS.followTicks, fixed: GULLS.fixedTicks.normal, falling: GULLS.fallTicks, leaving: GULLS.leaveTicks } as const;
const toy = new MeshBasicMaterial();

function flock(players = 4) {
  const state = createMatch(level, { players, round: 0 });
  const lambonas = new Lambonas(level, players, toy, new Vision());
  const messes = state.players.map((_, index) => new Mess(createCharacter(PERSON_IDS[index], toy)));
  const [birds, panels, cream, marks] = lambonas.group.children as [InstancedMesh, InstancedMesh, InstancedMesh, Mesh<BufferGeometry>];
  const set = (change: Partial<Gull>): void => state.gulls.forEach((gull) => Object.assign(gull, change));
  const update = (seconds: number): void => lambonas.update(state.gulls, state, messes, seconds);
  return { state, lambonas, messes, birds, panels, cream, marks, set, update };
}

const trianglesOf = (mesh: Mesh): number => {
  const { geometry } = mesh;
  const corners = geometry.index?.count ?? geometry.getAttribute('position').count;
  const copies = mesh instanceof InstancedMesh ? mesh.count : (geometry as InstancedBufferGeometry).instanceCount;
  return mesh.visible ? (corners / 3) * copies : 0;
};

describe('A Lambona', () => {
  it('costs at most 3000 triangles and four calls with the four gulls at once', () => {
    const scene = flock();
    const { lambonas, state, set, update, messes } = scene;
    update(0);
    let most = 0;
    for (const [phase, ticks] of Object.entries(PHASES)) {
      set({ phase: phase as Gull['phase'], ticksLeft: ticks / 2 });
      for (const isStained of [false, true]) {
        for (const mess of messes) mess.update({ mode: 'running', stainTicks: isStained ? 60 : 0 }, 0.1);
        state.gulls.forEach((_, player) => lambonas.react({ type: 'gullMisses', player }, state.gulls));
        update(1);
        most = Math.max(most, (lambonas.group.children as Mesh[]).reduce((sum, mesh) => sum + trianglesOf(mesh), 0));
      }
    }
    expect(lambonas.group.children).toHaveLength(4);
    expect(most).toBeGreaterThan(1500);
    expect(most).toBeLessThanOrEqual(3000);
  });

  it('draws nothing while it is away', () => {
    const { update, lambonas } = flock();
    update(1);
    expect(lambonas.group.children.every(({ visible }) => !visible)).toBe(true);
  });

  it('keeps the shadow on the floor with reduced motion', () => {
    const { lambonas, marks, set, update } = flock();
    lambonas.isStill = true;
    for (const phase of ['following', 'fixed', 'falling'] as const) {
      set({ phase, ticksLeft: PHASES[phase] / 2 });
      update(1);
      expect(marks.visible, phase).toBe(true);
    }
  });

  it('wipes the stain while the ticks last and shakes the cloth afterwards', () => {
    const { messes, state } = flock();
    const [mess] = messes;
    mess.update({ mode: 'running', stainTicks: GULLS.stainTicks }, 0);
    expect(mess.stains()).toHaveLength(2);
    mess.update({ mode: 'running', stainTicks: 60 }, 1);
    expect(mess.cloth()).not.toBeNull();
    mess.update({ mode: 'stunned', stainTicks: 60 }, 0.1);
    expect(mess.cloth()).toBeNull();
    expect(mess.stains().length).toBeGreaterThan(0);
    mess.update({ mode: 'running', stainTicks: 0 }, 1 / 60);
    expect(mess.stains()).toEqual([]);
    expect(mess.cloth()).not.toBeNull();
    mess.update({ mode: 'running', stainTicks: 0 }, 1);
    expect(mess.cloth()).toBeNull();
    expect(state.players[0].stainTicks).toBe(0);
  });

  it('comes in from its side, waits above the shadow and laughs or hides its face', () => {
    const { state } = flock();
    const side = gullSide(state.sky, 0);
    const from = { x: 0, y: 4, z: 0 };
    const manner = { mood: 'laughing', side, from, seconds: 0.3, isStill: false } as const;
    const gull: Gull = { target: 0, phase: 'following', ticksLeft: GULLS.followTicks, x: 0, z: 0 };
    const start = flightOf(gull, manner);
    const arrived = flightOf({ ...gull, ticksLeft: 0 }, manner);
    expect(start.x * side).toBeGreaterThan(15);
    expect(Math.abs(arrived.x)).toBeLessThan(3);
    const after: Gull = { ...gull, phase: 'leaving', ticksLeft: GULLS.leaveTicks * 0.7 };
    expect(flightOf(after, manner).cover).toBe(0);
    expect(flightOf(after, { ...manner, mood: 'ashamed' }).cover).toBe(1);
    expect(flightOf({ ...after, ticksLeft: 1 }, manner).x * side).toBeLessThan(-15);
  });

  it('leaves out the gulls of the rivals who are out of sight', () => {
    const { state, set, birds } = flock();
    const vision = new Vision();
    const camera = new PerspectiveCamera(30, 1, 1, 100);
    camera.position.set(0, 30, 0);
    camera.lookAt(0, 0, 0);
    vision.look(camera);
    const lambonas = new Lambonas(level, 4, toy, vision);
    set({ phase: 'fixed', ticksLeft: 10, x: 60, z: 0 });
    Object.assign(state.gulls[1], { x: 0 });
    lambonas.update(state.gulls, state, [], 1);
    expect(birds.count).toBe(0);
    expect((lambonas.group.children[0] as InstancedMesh).count).toBe(2);
  });
});
