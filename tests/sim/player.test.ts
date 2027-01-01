import { describe, expect, it } from 'vitest';
import { distancesFrom } from '../../src/sim/maze/distances';
import { generateLevel } from '../../src/sim/maze/generate';
import { corridorAxis, isPlaza, neighbour, openSides, STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { heightOf } from '../../src/sim/player';
import { nextRandom } from '../../src/sim/random';
import { cellAt, centreX, centreZ } from '../../src/sim/space';
import { stepMatch } from '../../src/sim/match';
import { INPUT_RANGE, LOOKOUT, MAZE, PENALTY, PLAYER } from '../../src/sim/tuning';
import { arenaWith, EASTWARDS, JUMPING, startAt, STILL } from '../support/arena';

describe('walls', () => {
  it('never let a body through, however the stick is shaken', () => {
    const level = generateLevel('normal', 7);
    const state = startAt(level, 4);
    const random = { seed: 11 };
    const cells = state.players.map(({ x, z }) => cellAt(level.size, x, z));
    const wild = (): number => Math.round((nextRandom(random) * 2 - 1) * INPUT_RANGE);
    let inputs = state.players.map(() => STILL);
    for (let tick = 0; tick < 12000 && !state.over; tick++) {
      if (tick % 25 === 0) inputs = state.players.map(() => ({ x: wild(), z: wild(), jump: nextRandom(random) < 0.5, act: false, item: false }));
      stepMatch(level, state, inputs);
      state.players.forEach((player, index) => {
        if (player.mode === 'out') return;
        const cell = cellAt(level.size, player.x, player.z);
        const before = cells[index];
        cells[index] = cell;
        if (player.mode === 'reeled' || cell === before) return;
        const isNext = openSides(level, before).some((side) => neighbour(level.size, before, side) === cell);
        const isOneStepAway = distancesFrom(level, [before]).steps[cell] <= 2 && player.modeTicks === 0;
        expect(isNext || isOneStepAway, `${before} to ${cell}`).toBe(true);
      });
    }
  });

  it('guide a body that pushes against a corner into the opening beside it', () => {
    const level = generateLevel('normal', 7);
    const corner = Array.from(level.open, (_, cell) => cell).find((cell) => {
      const sides = openSides(level, cell);
      return sides.length === 1 && !isPlaza(level.size, cell) && corridorAxis(level, neighbour(level.size, cell, sides[0])) !== null;
    })!;
    const [side] = openSides(level, corner);
    const state = startAt(level);
    const [player] = state.players;
    const across = MAZE.corridor / 2 - PLAYER.radius;
    player.x = centreX(level.size, corner) + (STEP_X[side] === 0 ? across : 0);
    player.z = centreZ(level.size, corner) + (STEP_Z[side] === 0 ? across : 0);
    const push = { x: STEP_X[side] * INPUT_RANGE, z: STEP_Z[side] * INPUT_RANGE, jump: false, act: false, item: false };
    for (let tick = 0; tick < 45; tick++) stepMatch(level, state, [push]);
    expect(cellAt(level.size, player.x, player.z)).toBe(neighbour(level.size, corner, side));
  });
});

describe('jumping', () => {
  it('lifts the body one metre and lands after 36 ticks', () => {
    const { run, player } = arenaWith(null);
    const heights = Array.from({ length: PLAYER.jumpTicks + 4 }, () => {
      run(JUMPING, 1);
      return heightOf(player.airTicks);
    });
    expect(Math.max(...heights)).toBeCloseTo(1);
    expect(heights.filter((height) => height > 0)).toHaveLength(PLAYER.jumpTicks - 1);
  });

  it('remembers a press made just before landing, and forgets an early one', () => {
    for (const [early, jumps] of [[PLAYER.jumpMemory - 2, 1], [PLAYER.jumpMemory + 4, 0]]) {
      const { run } = arenaWith(null);
      run(JUMPING, 1);
      run(STILL, PLAYER.jumpTicks - 1 - early);
      run(JUMPING, 1);
      const events = run(STILL, PLAYER.jumpMemory + 6);
      expect(events.filter(({ type }) => type === 'jump')).toHaveLength(jumps);
    }
  });
});

describe('setbacks', () => {
  it('stuns on the spikes and protects afterwards, so blows do not chain', () => {
    const { run, player, hazardX } = arenaWith('spikes');
    player.x = hazardX;
    expect(run(STILL, 1)).toContainEqual({ type: 'stun', player: 0, hazard: 0 });
    run(EASTWARDS, PENALTY.stunTicks);
    expect(player.x).toBe(hazardX);
    expect(player.mode).toBe('running');
    expect(run(STILL, PENALTY.shieldTicks - 1).filter(({ type }) => type === 'stun')).toEqual([]);
  });

  it('reels the thread back to the last junction from the fire', () => {
    const { level, run, player, hazardX } = arenaWith('fire', 160);
    const events = run(EASTWARDS, 240);
    expect(events).toContainEqual({ type: 'reel', player: 0, to: 'knot', hazard: 0 });
    const knot = player.knot;
    expect(isPlaza(level.size, knot)).toBe(true);
    expect(player.thread.filter((cell) => cell === knot).length).toBeGreaterThan(1);
    expect(player.x).toBeLessThan(hazardX);
  });

  it('sends back to the centre only from the double laser, and only on hard', () => {
    for (const [difficulty, to] of [['normal', 'knot'], ['hard', 'centre']] as const) {
      const { run, player, hazardX } = arenaWith('laserDouble', 0, difficulty);
      player.x = hazardX;
      expect(run(STILL, 1)).toContainEqual({ type: 'reel', player: 0, to, hazard: 0 });
      run(STILL, PENALTY.centreTicks);
      expect(player.mode).toBe('running');
    }
  });

  it('blocks at the closed gate without hurting whoever waits', () => {
    const { run, player, hazardX } = arenaWith('gate', 0);
    player.x = hazardX - 1.5;
    expect(run(EASTWARDS, 60)).toEqual([]);
    expect(player.x).toBeLessThan(hazardX);
  });

  it('pushes away whoever the bar hits', () => {
    const { run, player, hazardX } = arenaWith('barHigh', 42);
    player.x = hazardX + 0.1;
    run(STILL, PENALTY.stunTicks);
    expect(player.x - hazardX).toBeGreaterThan(2);
  });
});

it('keeps the thread as the list of cells walked, in order', () => {
  const { run, player, level } = arenaWith(null);
  run(EASTWARDS, 200);
  expect(player.thread).toEqual(level.exits[0].path.slice(0, player.thread.length));
  expect(player.thread.length).toBeGreaterThan(4);
});

it('opens the view for whoever stands still on a lookout, until they move', () => {
  const level = generateLevel('normal', 3);
  const state = startAt(level);
  const [player] = state.players;
  player.x = centreX(level.size, level.lookouts[1]);
  player.z = centreZ(level.size, level.lookouts[1]);
  for (let tick = 0; tick < LOOKOUT.stillTicks; tick++) stepMatch(level, state, [STILL]);
  expect(state.events).toContainEqual({ type: 'lookout', player: 0, lookout: 1 });
  expect(player.lookoutTicks).toBe(LOOKOUT.viewTicks);
  stepMatch(level, state, [EASTWARDS]);
  expect(player.lookoutTicks).toBe(0);
});
