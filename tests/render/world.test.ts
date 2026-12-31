import { type BufferGeometry, DataTexture, InstancedMesh, type Material, Mesh, type Object3D, Sprite, Vector3 } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Particles, WOOL } from '../../src/render/effects/Particles';
import { WorldView } from '../../src/render/WorldView';
import { MATCH } from '../../src/sim/tuning';
import { MatchRun } from '../../src/game/MatchRun';
import { generateLevel } from '../../src/sim/maze/generate';
import type { SimEvent } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

beforeEach(stubCanvas);
afterEach(() => vi.unstubAllGlobals());

const seats = ['maruxa', 'suso', 'pura', 'anxo'].map((character) => ({ character, skill: 'easy' as const }));
const entrants = (['maruxa', 'suso', 'pura', 'anxo'] as const).map((role) => ({ role }));

function build(extras: object = {}): { world: WorldView; run: MatchRun } {
  const level = generateLevel('easy', 3);
  Object.assign(level, extras);
  const steps = WorldView.assemble({ level, entrants, atlas: new DataTexture(), speech: () => 'Ola' });
  let step = steps.next();
  while (!step.done) step = steps.next();
  return { world: step.value, run: new MatchRun(level, { difficulty: 'easy', seed: 3, round: 0, seats }) };
}

function resourcesOf(root: Object3D): Set<BufferGeometry | Material | InstancedMesh> {
  const found = new Set<BufferGeometry | Material | InstancedMesh>();
  root.traverse((part) => {
    if (part instanceof InstancedMesh) found.add(part);
    if (part instanceof Mesh) for (const item of [part.geometry, part.material].flat()) found.add(item);
  });
  return found;
}

function play({ world, run }: ReturnType<typeof build>, seconds: number): void {
  for (let frame = 0; frame < seconds * 30; frame++) {
    for (const event of run.advance(1 / 30)) world.react(event);
    world.update(run.snapshot(), 1 / 30);
  }
}

it('gives back every geometry, material and instance when the match ends', () => {
  const match = build();
  match.run.skipOverview();
  play(match, 8);
  const resources = resourcesOf(match.world.scene);
  expect(resources.size).toBeGreaterThan(60);
  const freed = new Set<unknown>();
  for (const item of resources) (item as Mesh['geometry']).addEventListener('dispose', () => freed.add(item));
  match.world.dispose();
  const forgotten = [...resources].filter((item) => !freed.has(item));
  expect(forgotten.map((item) => `${item.type} ${'name' in item ? item.name : ''}`)).toEqual([]);
  expect(match.world.scene.children).toEqual([]);
});

it('gives everything back when it is restarted with a gull in the air and somebody stained', () => {
  const match = build();
  match.run.skipOverview();
  play(match, 6);
  const { state } = match.run;
  Object.assign(state.gulls[0], { phase: 'falling', ticksLeft: 10, x: state.players[0].x, z: state.players[0].z });
  state.players[1].stainTicks = 100;
  play(match, 0.1);
  match.world.react({ type: 'gullMisses', player: 0 });
  play(match, 0.1);
  const resources = resourcesOf(match.world.scene);
  const freed = new Set<unknown>();
  for (const item of resources) (item as Mesh['geometry']).addEventListener('dispose', () => freed.add(item));
  match.world.dispose();
  expect([...resources].filter((item) => !freed.has(item))).toEqual([]);
  expect(match.world.scene.children).toEqual([]);
});

it('hides the rivals that are out of sight and leaves their thread', () => {
  const match = build();
  match.run.skipOverview();
  play(match, 6);
  const { state } = match.run;
  Object.assign(state.players[1], { x: state.players[0].x + 20, z: state.players[0].z });
  play(match, 0.1);
  const holders = match.world.scene.getObjectsByProperty('type', 'SkinnedMesh').map(({ parent }) => parent!);
  const isFar = holders.filter(({ position }) => Math.abs(position.x - state.players[1].x) < 1 && Math.abs(position.z - state.players[1].z) < 1);
  for (const { visible } of isFar) expect(visible).toBe(false);
  match.world.dispose();
});

it('carries on when it hears an event or meets a hazard that it does not know', () => {
  const level = generateLevel('easy', 3);
  const match = build({ hazards: level.hazards.map((hazard) => ({ ...hazard, kind: 'gaivota' })) });
  match.run.skipOverview();
  play(match, 5);
  for (const event of [{ type: 'volcano', player: 0 }, { type: 'advice', player: 0, advice: 4 }, { type: 'truceStarts', player: 0, helper: 3 }]) {
    expect(() => match.world.react(event as SimEvent)).not.toThrow();
  }
  match.world.dispose();
});

it('gives everything back when the loading is abandoned halfway', () => {
  const dispose = vi.spyOn(WorldView.prototype, 'dispose');
  const steps = WorldView.assemble({ level: generateLevel('easy', 3), entrants, atlas: new DataTexture(), speech: null });
  for (let step = 0; step < 4; step++) steps.next();
  expect(dispose).not.toHaveBeenCalled();
  steps.return(undefined as never);
  expect(dispose).toHaveBeenCalledTimes(1);
  dispose.mockRestore();
});

it.each(['cans', 'xabaril'] as const)('undoes in wool only the boar when it is beaten, not the dogs: %s', (chaser) => {
  const burst = vi.spyOn(Particles.prototype, 'burst');
  const match = build({ chaser });
  match.run.skipOverview();
  play(match, 6);
  burst.mockClear();
  match.world.react({ type: 'chaserDefeated', player: 0 });
  play(match, 1.5);
  const isWool = burst.mock.calls.some(([{ colours, count }]) => colours === WOOL.colours && count === WOOL.count);
  expect(isWool).toBe(chaser === 'xabaril');
  match.world.dispose();
  burst.mockRestore();
});

it.each([[360, 640], [844, 390], [1280, 800]])('marks which one is you before the race, with the same size on screen from afar and from near, at %ix%i', (width, height) => {
  const match = build();
  const { world, run } = match;
  world.rig.resize(width, height);
  const mark = world.scene.children.find((part) => part instanceof Sprite)!;
  const tallOnScreen = (): number => {
    const foot = mark.position.clone().project(world.rig.camera);
    const away = mark.position.distanceTo(world.rig.camera.position);
    const top = mark.position.clone().add(new Vector3(0, mark.scale.y, 0).applyQuaternion(world.rig.camera.quaternion)).project(world.rig.camera);
    expect(away).toBeGreaterThan(5);
    return ((top.y - foot.y) / 2) * height;
  };
  play(match, 0.1);
  expect(mark.visible).toBe(true);
  expect(mark.position.x).toBeCloseTo(run.state.players[0].x);
  expect(tallOnScreen()).toBeGreaterThan(36);
  run.skipOverview();
  play(match, 1);
  expect(tallOnScreen()).toBeGreaterThan(36);
  expect(tallOnScreen()).toBeLessThan(70);
  while (run.state.tick < -MATCH.countdownTicks) play(match, 0.1);
  play(match, 0.1);
  expect(mark.visible).toBe(false);
  world.dispose();
});
