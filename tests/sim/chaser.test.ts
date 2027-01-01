import { describe, expect, it } from 'vitest';
import { generateLevel } from '../../src/sim/maze/generate';
import { neighbour, openSides } from '../../src/sim/maze/grid';
import { stepMatch } from '../../src/sim/match';
import { cellAt, centreX, centreZ } from '../../src/sim/space';
import { CHASER, INPUT_RANGE, WEAPON } from '../../src/sim/tuning';
import type { Difficulty, Level, MatchState, PlayerInput, SimEvent } from '../../src/sim/types';
import { throwAtChaser } from '../../src/sim/weapons';
import { startAt, STILL } from '../support/arena';

function besideTheDen(difficulty: Difficulty): { level: Level; state: MatchState } {
  const level = generateLevel(difficulty, 5);
  const state = startAt(level);
  const { den } = level.territory;
  const cell = neighbour(level.size, den, openSides(level, den)[0]);
  state.players[0].x = centreX(level.size, cell);
  state.players[0].z = centreZ(level.size, cell);
  state.players[0].thread = [cell];
  state.players[0].knot = cell;
  return { level, state };
}

function play({ level, state }: { level: Level; state: MatchState }, input: PlayerInput, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let tick = 0; tick < ticks; tick++) {
    stepMatch(level, state, [input]);
    events.push(...state.events);
    const cell = cellAt(level.size, state.chaser.x, state.chaser.z);
    expect(level.territory.cells).toContain(cell);
  }
  return events;
}

describe('the chaser', () => {
  it('warns for 0.8 seconds before it moves', () => {
    const scene = besideTheDen('normal');
    expect(play(scene, STILL, 1)).toContainEqual({ type: 'chaserWakes', player: 0 });
    const { x, z } = scene.state.chaser;
    play(scene, STILL, CHASER.warnTicks);
    expect(scene.state.chaser).toMatchObject({ x, z, mode: 'chasing' });
  });

  it('sends whoever it catches to the last junction on easy and to the centre otherwise', () => {
    for (const [difficulty, to] of [['easy', 'knot'], ['normal', 'centre'], ['hard', 'centre']] as const) {
      const scene = besideTheDen(difficulty);
      expect(play(scene, STILL, 150)).toContainEqual({ type: 'reel', player: 0, to, hazard: null });
    }
  });

  it('gives up when its prey leaves, never steps out of its territory and goes back to sleep', () => {
    const scene = besideTheDen('normal');
    play(scene, STILL, CHASER.warnTicks + 10);
    const [player] = scene.state.players;
    player.x = 0;
    player.z = 0;
    expect(play(scene, STILL, 200)).toContainEqual({ type: 'chaserGivesUp' });
    expect(scene.state.chaser.mode).toBe('asleep');
  });

  it('falls to one chestnut thrown while running away with it behind, and returns 15 seconds later', () => {
    const scene = besideTheDen('normal');
    const { state } = scene;
    const [player] = state.players;
    player.armed = true;
    const awayX = Math.sign(player.x - state.chaser.x);
    const awayZ = Math.sign(player.z - state.chaser.z);
    player.facingX = awayX;
    player.facingZ = awayZ;
    const fleeing = { ...STILL, x: awayX * INPUT_RANGE, z: awayZ * INPUT_RANGE };
    expect(play(scene, { ...fleeing, act: true }, 1)).toContainEqual({ type: 'chaserDefeated', player: 0 });
    expect(player.armed).toBe(false);
    play(scene, fleeing, WEAPON.throwTicks - 1);
    expect(player.facingX * awayX + player.facingZ * awayZ, 'still turned towards it').toBeLessThan(-0.9);
    play(scene, fleeing, 1);
    expect(player.facingX * awayX + player.facingZ * awayZ, 'running on').toBeGreaterThan(0.9);
    player.x = 0;
    player.z = 0;
    expect(play(scene, STILL, CHASER.returnTicks)).toContainEqual({ type: 'chaserReturns' });
  });

  it.each([
    ['right', 1, 0],
    ['down', 0, 1],
    ['left', -1, 0],
    ['up', 0, -1],
  ])('falls to a chestnut thrown over the walls from its %s within reach, and to none from further away', (_, sideX, sideZ) => {
    for (const [distance, falls] of [[WEAPON.reach - 0.1, true], [WEAPON.reach + 0.1, false]] as const) {
      const { state } = besideTheDen('normal');
      const [player] = state.players;
      player.armed = true;
      player.x = state.chaser.x + sideX * distance;
      player.z = state.chaser.z + sideZ * distance;
      throwAtChaser(state, 0);
      expect(state.chaser.mode === 'defeated').toBe(falls);
      expect(player.armed).toBe(!falls);
    }
  });

  it('keeps the chestnut when there is nothing near to throw it at', () => {
    const level = generateLevel('normal', 5);
    const state = startAt(level);
    state.players[0].armed = true;
    stepMatch(level, state, [{ ...STILL, act: true }]);
    expect(state.events).toContainEqual({ type: 'gesture', player: 0 });
    expect(state.players[0].armed).toBe(true);
  });
});

it('gives one chestnut to whoever steps on it, which grows back later', () => {
  const level = generateLevel('normal', 5);
  const state = startAt(level, 2);
  for (const player of state.players) {
    player.x = centreX(level.size, level.weapons[0]);
    player.z = centreZ(level.size, level.weapons[0]);
  }
  stepMatch(level, state, [STILL, STILL]);
  expect(state.players.map(({ armed }) => armed)).toEqual([true, false]);
  for (let tick = 0; tick < WEAPON.regrowTicks; tick++) stepMatch(level, state, [STILL, STILL]);
  expect(state.players.map(({ armed }) => armed)).toEqual([true, true]);
});
