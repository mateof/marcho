import { describe, expect, it } from 'vitest';
import { stepMatch } from '../../src/sim/match';
import { neighbour, openSides, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { cellAt, centreX, centreZ } from '../../src/sim/space';
import { CHASER, DOGS, PLAYER, RELIEF } from '../../src/sim/tuning';
import { corridorWithDrop, EASTWARDS, STILL } from '../support/arena';
import { type Scene, sceneIn, sceneOf, standOn, towardsSide } from '../support/scene';

const DOGS_ROUND = 1;
const SHOUTING = { ...STILL, act: true };

function besideTheirDen(seed = 5): Scene {
  const scene = sceneIn('normal', seed, DOGS_ROUND);
  const { level } = scene;
  const { den } = level.territory;
  standOn(scene, scene.players[0], neighbour(level.size, den, openSides(level, den)[0]));
  return scene;
}

function untilBitten(scene: Scene): void {
  scene.play(STILL, CHASER.warnTicks + 1);
  for (let tick = 0; tick < 200 && scene.players[0].bittenTicks === 0; tick++) scene.play(STILL, 1);
  expect(scene.state.events).toContainEqual({ type: 'bite', player: 0 });
}

describe('the dogs of the village', () => {
  it('bite the trousers instead of sending anybody back', () => {
    const scene = besideTheirDen();
    untilBitten(scene);
    const { x, z } = scene.players[0];
    const events = scene.play(STILL, 60);
    expect(events.filter(({ type }) => type === 'reel')).toEqual([]);
    expect(scene.players[0]).toMatchObject({ x, z, mode: 'running' });
    expect(scene.state.chaser.mode).toBe('biting');
  });

  it('slow whoever drags them along', () => {
    const scene = besideTheirDen();
    untilBitten(scene);
    const { level, players } = scene;
    const [player] = players;
    const [side] = openSides(level, player.thread[player.thread.length - 1]);
    const { x, z } = player;
    scene.play(towardsSide(side), 20);
    const walked = Math.abs(player.x - x) + Math.abs(player.z - z);
    expect(walked).toBeGreaterThan(0.3);
    expect(walked).toBeLessThanOrEqual(20 * PLAYER.speed * DOGS.bittenPace + 0.01);
  });

  it('let go at the third shout, each of them announced so it can be shown', () => {
    const scene = besideTheirDen();
    untilBitten(scene);
    const events = Array.from({ length: DOGS.shoutsToFree }, () => [...scene.play(SHOUTING, 1), ...scene.play(STILL, 4)]).flat();
    expect(events.filter(({ type }) => type === 'shout')).toEqual([1, 2, 3].map((count) => ({ type: 'shout', player: 0, count })));
    expect(events).toContainEqual({ type: 'letGo', player: 0 });
    expect(scene.players[0]).toMatchObject({ bittenTicks: 0, isPatched: true });
    expect(scene.state.chaser.mode).toBe('returning');
  });

  it.each([
    ['Herminia', 'herminia', 'greet'],
    ['Farruco', 'farruco', 'truceStarts'],
  ] as const)('are shouted at first of all, even beside %s', (_, neighbourKind, otherEvent) => {
    const scene = sceneIn('easy', 5, DOGS_ROUND);
    const { level, players, state } = scene;
    const [player] = players;
    const { cell } = [...level.hazards, ...level.helpers].find(({ kind }) => kind === neighbourKind)!;
    standOn(scene, player, cell);
    player.bittenTicks = DOGS.bittenTicks;
    state.chaser.mode = 'biting';
    state.chaser.target = 0;
    const bitten = scene.play(SHOUTING, 1);
    expect(bitten).toContainEqual({ type: 'shout', player: 0, count: 1 });
    expect(bitten.filter(({ type }) => type === otherEvent)).toEqual([]);
    player.bittenTicks = 0;
    state.chaser.mode = 'returning';
    scene.play(STILL, 1);
    expect(scene.play(SHOUTING, 1).map(({ type }) => type)).toContain(otherEvent);
  });

  it('always let go in the end, even of somebody who does nothing', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const scene = besideTheirDen(seed);
      untilBitten(scene);
      expect(scene.play(STILL, DOGS.bittenTicks)).toContainEqual({ type: 'letGo', player: 0 });
    }
  });

  it('sit down when somebody shouts just before the bite, and the shout takes no food', () => {
    const scene = besideTheirDen();
    const { players, state } = scene;
    const [player] = players;
    player.armed = true;
    player.carries = 'loaf';
    scene.play(STILL, CHASER.warnTicks);
    const isClose = (): boolean => Math.abs(state.chaser.x - player.x) + Math.abs(state.chaser.z - player.z) < 1.2;
    for (let tick = 0; tick < 200 && !isClose(); tick++) scene.play(STILL, 1);
    const events = [...scene.play(SHOUTING, 1), ...scene.play(STILL, DOGS.shoutTicks - 2)];
    expect(events).toContainEqual({ type: 'shout', player: 0, count: 0 });
    expect(events).toContainEqual({ type: 'dogSits', player: 0 });
    expect(events.filter(({ type }) => type === 'bite')).toEqual([]);
    expect(player).toMatchObject({ armed: true, carries: 'loaf', bittenTicks: 0 });
  });

  it('are the only ones to be shouted at: beside any other chaser nobody shouts', () => {
    const { level, players } = besideTheirDen();
    const scene = sceneOf({ ...level, chaser: 'xabaril' });
    standOn(scene, scene.players[0], players[0].knot);
    const events = Array.from({ length: CHASER.warnTicks }, () => [...scene.play(SHOUTING, 1), ...scene.play(STILL, 1)]).flat();
    expect(events).toContainEqual(expect.objectContaining({ type: 'chaserWakes' }));
    expect(events.filter(({ type }) => type === 'shout')).toEqual([]);
  });

  it('cannot be held off by shouting without a pause', () => {
    const scene = besideTheirDen();
    scene.play(STILL, CHASER.warnTicks);
    const shouts = Array.from({ length: DOGS.shoutWait }, (_, tick) => scene.play(tick % 2 === 0 ? SHOUTING : STILL, 1)).flat();
    expect(shouts.filter((event) => event.type === 'shout' && event.count === 0).length).toBeLessThanOrEqual(1);
  });

  it('forget everything for the food thrown at them from afar', () => {
    const scene = besideTheirDen();
    const { level, state, players } = scene;
    const [player] = players;
    scene.play(STILL, 1);
    player.armed = true;
    player.carries = 'loaf';
    state.chaser.x = player.x + 4;
    state.chaser.z = player.z;
    player.facingX = 1;
    player.facingZ = 0;
    expect(scene.play(SHOUTING, 1)).toContainEqual({ type: 'chaserDefeated', player: 0 });
    expect(player).toMatchObject({ armed: false, carries: null });
    scene.play(STILL, CHASER.returnTicks);
    expect(state.chaser).toMatchObject({ x: centreX(level.size, level.territory.den), z: centreZ(level.size, level.territory.den) });
  });

  it('go in a pack of three that never leaves its ground', () => {
    const scene = besideTheirDen();
    const { level, state } = scene;
    expect(state.pack).toHaveLength(DOGS.packSize);
    const { cells } = level.territory;
    scene.play(STILL, 400, () => {
      for (const { x, z } of state.pack) {
        const cell = cells.find((each) => {
          const gapX = Math.abs(centreX(level.size, each) - x);
          return gapX <= 1.61 && Math.abs(centreZ(level.size, each) - z) <= 1.61;
        });
        expect(cell).toBeDefined();
      }
    });
  });

  it('let go of their victim when somebody else throws food at them', () => {
    const scene = sceneIn('normal', 5, DOGS_ROUND, 2);
    const { level, state, players } = scene;
    const [victim, friend] = players;
    const { den } = level.territory;
    standOn(scene, victim, neighbour(level.size, den, openSides(level, den)[0]));
    untilBitten(scene);
    friend.x = victim.x + 3;
    friend.z = victim.z;
    friend.facingX = -1;
    friend.facingZ = 0;
    friend.armed = true;
    friend.carries = 'loaf';
    stepMatch(level, state, [STILL, SHOUTING]);
    expect(state.events).toContainEqual({ type: 'letGo', player: 0 });
    expect(state.events).toContainEqual({ type: 'chaserDefeated', player: 1 });
    expect(victim).toMatchObject({ bittenTicks: 0, isPatched: true });
    expect(state.chaser.mode).toBe('defeated');
  });

  it('stay in the cell of their victim at the very exit, and find the way back home', () => {
    for (let seed = 1; seed <= 6; seed++) {
      const scene = sceneIn('normal', seed, DOGS_ROUND);
      const { level, state, players } = scene;
      const [player] = players;
      for (const { cell, side } of level.exits) {
        standOn(scene, player, cell);
        player.x += STEP_X[side] * 1.5;
        player.z += STEP_Z[side] * 1.5;
        player.facingX = -STEP_X[side];
        player.facingZ = -STEP_Z[side];
        player.bittenTicks = 20;
        state.chaser.mode = 'biting';
        state.chaser.target = 0;
        scene.play(STILL, 19, () => expect(cellAt(level.size, state.chaser.x, state.chaser.z)).toBe(cell));
        expect(scene.play(STILL, 1)).toContainEqual({ type: 'letGo', player: 0 });
        scene.play(STILL, 60);
        expect(state.chaser.mode).toBe('returning');
      }
    }
  });

  it('let go of whoever jumps down a drop and stay above', () => {
    const { level, state, player, run, high, low } = corridorWithDrop();
    level.chaser = 'cans';
    level.territory = { den: high, cells: [high] };
    player.x = centreX(level.size, high);
    player.bittenTicks = DOGS.bittenTicks;
    state.chaser.mode = 'biting';
    state.chaser.target = 0;
    for (let tick = 0; tick < 120 && !player.fall; tick++) run(EASTWARDS, 1);
    expect(state.events.map(({ type }) => type)).toEqual(['fall', 'letGo']);
    for (let tick = 0; tick < RELIEF.fallTicks * 2; tick++) {
      run(STILL, 1);
      expect(cellAt(level.size, state.chaser.x, state.chaser.z)).toBe(high);
    }
    expect(cellAt(level.size, player.x, player.z)).toBe(low);
    expect(player).toMatchObject({ bittenTicks: 0, mode: 'running' });
  });

  it('come back in from outside the maze', () => {
    const scene = sceneIn('normal', 1, DOGS_ROUND);
    const { level, state } = scene;
    const [{ cell, side }] = level.exits;
    state.chaser.x = centreX(level.size, cell) + STEP_X[side] * 2;
    state.chaser.z = centreZ(level.size, cell) + STEP_Z[side] * 2;
    state.chaser.mode = 'returning';
    scene.play(STILL, 20);
    expect(cellAt(level.size, state.chaser.x, state.chaser.z)).toBe(cell);
  });
});
