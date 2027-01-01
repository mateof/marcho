import { type BufferGeometry, DataTexture, DirectionalLight, InstancedMesh, type Material, Mesh, type Object3D, type ShaderMaterial, Sprite, Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { areaOf } from '../../src/render/CameraRig';
import { EdgeMarks, MARK_REACH } from '../../src/render/effects/EdgeMarks';
import { Particles, WOOL } from '../../src/render/effects/Particles';
import { Vignette } from '../../src/render/effects/Vignette';
import { lookOf } from '../../src/render/maps';
import { Sea } from '../../src/render/maze/Sea';
import { groundInRace, WorldView } from '../../src/render/WorldView';
import { placeOnSlide, seatOn } from '../../src/sim/slides';
import { centreX, centreZ } from '../../src/sim/space';
import { NO_TRICKS } from '../../src/sim/tricks';
import { MATCH, RELIEF } from '../../src/sim/tuning';
import { MatchRun } from '../../src/game/MatchRun';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import type { SimEvent } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

vi.mock('../../src/render/maps', async (original) => {
  const { TRIALS, withTrialLooks } = await import('../support/trialMaps');
  return withTrialLooks(await original<typeof import('../../src/render/maps')>(), TRIALS);
});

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
  return { world: step.value, run: new MatchRun(level, { map: 'porto', difficulty: 'easy', seed: 3, round: 0, rules: { slaps: false, items: false }, seats }) };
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

it.each(PLAYABLE_MAPS.filter((map) => lookOf(map).sea))('lights %s and paints its sea with its own look, not with that of another place', (map) => {
  const { light, sea } = lookOf(map);
  const seaMade = vi.spyOn(Sea.prototype, 'update');
  const match = build({ map });
  play(match, 0.1);
  const sun = match.world.scene.children.find((child) => child instanceof DirectionalLight)!;
  const { mesh } = seaMade.mock.contexts[0] as Sea;
  expect(sun.color.getHex()).toBe(light.sun);
  expect(mesh.material.uniforms.deep.value.getHex()).toBe(sea!.deep);
  match.world.dispose();
  seaMade.mockRestore();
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

describe.each([[390, 844], [844, 390], [1280, 800]])('the race at %ix%i', (width, height) => {
  const drawnBy = (world: WorldView, part: EdgeMarks | Vignette): Mesh => world.scene.children.find((child): child is Mesh => child instanceof Mesh && child.renderOrder === part.mesh.renderOrder)!;
  const duskOf = (world: WorldView): number => {
    const { visible, material } = drawnBy(world, new Vignette());
    return visible ? (material as ShaderMaterial).uniforms.share.value : 0;
  };
  const race = (): ReturnType<typeof build> => {
    const match = build();
    match.world.rig.resize(width, height);
    play(match, 0.1);
    expect(duskOf(match.world)).toBe(0);
    match.run.skipOverview();
    while (match.run.state.tick < 5) play(match, 0.1);
    return match;
  };
  const chasedFrom = ({ world, run }: ReturnType<typeof build>, away: number): { x: number; y: number }[] => {
    const snapshot = run.snapshot();
    const [me] = snapshot.places;
    Object.assign(run.state.chaser, { mode: 'chasing', target: 0 });
    world.update({ ...snapshot, movers: [], chaser: { ...snapshot.chaser, x: me.x + away, z: me.z } }, 0);
    const { visible, geometry } = drawnBy(world, new EdgeMarks());
    const place = geometry.getAttribute('place');
    return Array.from({ length: visible ? (geometry as Mesh['geometry'] & { instanceCount: number }).instanceCount : 0 }, (_, index) => ({ x: place.getX(index), y: place.getY(index) }));
  };

  it('shows the ground that the rules give and darkens the edges', () => {
    const { world, run } = race();
    const ground = groundInRace(run.level, false);
    expect(areaOf(world.rig.groundCorners()) / ground).toBeCloseTo(1, 1);
    expect(duskOf(world)).toBe(1);
    world.dispose();
  });

  it('marks the chaser only while it is out of the picture, inside the frame and away from what is covered', () => {
    const match = race();
    expect(chasedFrom(match, 3)).toEqual([]);
    const frame = { left: 20, top: 20, width: width - 60, height: height - 40 };
    match.world.leaveFree(frame, []);
    const [free, ...others] = chasedFrom(match, 60);
    expect(others).toEqual([]);
    expect(free.x).toBeCloseTo(width - 40 - MARK_REACH);
    match.world.leaveFree(frame, [{ left: free.x - 10, top: free.y - 10, width: 20, height: 20 }]);
    const [moved] = chasedFrom(match, 60);
    expect(Math.hypot(moved.x - free.x, moved.y - free.y)).toBeGreaterThanOrEqual(MARK_REACH);
    match.world.dispose();
  });

  it('draws in detail every wall in view, so that nobody sees where the plain ones begin', () => {
    const { world } = race();
    const walls = world.scene.children.find(({ children: [first] }) => first instanceof InstancedMesh && first.customDepthMaterial)!;
    const piles = walls.children.slice(1) as InstancedMesh[];
    const [detailed, plain] = [0, 1].map((side) => piles.filter((_, index) => index % 2 === side).reduce((sum, { count }) => sum + count, 0));
    expect(detailed).toBeGreaterThan(50);
    expect(plain).toBe(0);
    world.dispose();
  });

  it('keeps everything in view between the sun and the end of its shadows', () => {
    const { world } = race();
    const sun = world.scene.children.find((child) => child instanceof DirectionalLight)!;
    sun.updateMatrixWorld();
    sun.shadow.updateMatrices(sun);
    for (const { x, z } of world.rig.groundCorners()) {
      for (const y of [0, 4]) {
        const lit = new Vector3(x, y, z).project(sun.shadow.camera);
        for (const reach of lit.toArray()) expect(Math.abs(reach)).toBeLessThanOrEqual(1);
      }
    }
    world.dispose();
  });
});

it('follows whoever falls down a drop without a jerk of the camera, and gives the relief back at the end', () => {
  const level = generateLevel('normal', 5, 0, 'redes');
  const steps = WorldView.assemble({ level, entrants, atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  const run = new MatchRun(level, { map: 'redes', difficulty: 'normal', seed: 5, round: 0, rules: NO_TRICKS, seats });
  const match = { world, run };
  run.skipOverview();
  while (run.state.tick < 5) play(match, 0.2);
  const [{ from, to }] = level.drops;
  const [player] = run.state.players;
  const stand = (cell: number): void => {
    Object.assign(player, { x: centreX(level.size, cell), z: centreZ(level.size, cell), vx: 0, vz: 0, mode: 'running', heldBy: null, fall: null, thread: [cell] });
    run.advance(4 / 60);
  };
  stand(from);
  for (let frame = 0; frame < 120; frame++) world.update(run.snapshot(), 1 / 30);
  const above = world.rig.focus.y;
  expect(above).toBeCloseTo(level.heights[from] * RELIEF.levelHeight, 1);
  stand(to);
  let last = above;
  for (let frame = 0; frame < 120; frame++) {
    world.update(run.snapshot(), 1 / 60);
    expect(last - world.rig.focus.y).toBeLessThan(RELIEF.dropLevels * RELIEF.levelHeight * 0.07);
    last = world.rig.focus.y;
  }
  expect(above - last).toBeCloseTo(RELIEF.dropLevels * RELIEF.levelHeight, 1);
  const resources = resourcesOf(world.scene);
  const freed = new Set<unknown>();
  for (const item of resources) (item as Mesh['geometry']).addEventListener('dispose', () => freed.add(item));
  world.dispose();
  expect([...resources].filter((item) => !freed.has(item))).toEqual([]);
});

it('looks further ahead for whoever slides, and not at all with reduced motion', () => {
  const level = generateLevel('normal', 5, 0, 'redes');
  const steps = WorldView.assemble({ level, entrants, atlas: new DataTexture(), speech: null });
  let step = steps.next();
  while (!step.done) step = steps.next();
  const world = step.value;
  const run = new MatchRun(level, { map: 'redes', difficulty: 'normal', seed: 5, round: 0, rules: NO_TRICKS, seats });
  run.state.tick = 600;
  const along = 1.4;
  const at = placeOnSlide(level, level.slides[0], along, 0);
  Object.assign(run.state.players[0], at, { facingX: 1, facingZ: 0 });
  const still = run.snapshot();
  const places = still.places.map((place, index) => (index === 0 ? { ...place, ...at } : place));
  const leadWhen = (isReduced: boolean, isSliding: boolean): number => {
    world.isReduced = isReduced;
    run.state.players[0].slide = isSliding ? { ...seatOn(0), along } : null;
    for (let frame = 0; frame < 200; frame++) world.update({ ...still, places }, 1 / 30);
    return world.rig.focus.x - at.x;
  };
  expect([leadWhen(false, false), leadWhen(false, true)]).toEqual([expect.closeTo(1.1), expect.closeTo(2.2)]);
  expect([leadWhen(true, false), leadWhen(true, true)]).toEqual([expect.closeTo(0), expect.closeTo(0)]);
  world.dispose();
});
