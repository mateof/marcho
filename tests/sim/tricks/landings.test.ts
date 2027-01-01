import { describe, expect, it } from 'vitest';
import { WEST } from '../../../src/sim/maze/grid';
import { TRICK_LIMITS } from '../../../src/sim/tricks/tables';
import type { TrickId } from '../../../src/sim/tricks/types';
import { MAZE, RELIEF } from '../../../src/sim/tuning';
import type { SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { bodyAt, trickArena, type TrickArena } from '../../support/trickArena';

const EDGE = 5;
const IDLE = [STILL, STILL];

function onTheEdge(): TrickArena {
  const arena = trickArena(2);
  const { level, state, placeAt } = arena;
  const { path } = level.exits[0];
  const [from, to] = [path[EDGE], path[EDGE + 1]];
  state.tricks!.baskets = [];
  state.chaser.x = -900;
  level.drops.push({ from, to });
  level.passages[to] &= ~(1 << WEST);
  for (const cell of path.slice(0, EDGE + 1)) level.heights[cell] = RELIEF.dropLevels;
  placeAt(0, 1);
  placeAt(1, EDGE, MAZE.cell / 2 - 0.01);
  return arena;
}

function landing(): TrickArena {
  const arena = onTheEdge();
  arena.run([STILL, EASTWARDS], 1);
  while (arena.state.players[1].fall === null) arena.run([STILL, EASTWARDS], 1);
  while (arena.state.players[1].fall !== null) arena.run(IDLE, 1);
  return arena;
}

function hitWith({ state, run }: TrickArena, trick: 'vieira' | 'fire', warnedBefore: number): SimEvent[] {
  const [breather, victim] = state.players;
  if (trick === 'fire') {
    Object.assign(breather, { x: victim.x + 2, z: victim.z, facingX: -1, facingZ: 0 });
    state.tricks!.bodies.push({ ...bodyAt(breather.x, breather.z), trick, by: 0, ticksLeft: 60 + 30 - warnedBefore });
  } else state.tricks!.bodies.push({ ...bodyAt(victim.x, victim.z), trick, by: 0, vx: 0.01, warned: [{ victim: 1, tick: state.tick - warnedBefore }] });
  return run(IDLE, 1).filter((event) => (event.type === 'trick' || event.type === 'trickMisses') && event.player === 1);
}

const outcome = (trick: TrickId, isHit: boolean): SimEvent => (isHit ? { type: 'trick', player: 1, trick, by: 0 } : { type: 'trickMisses', player: 1, trick, by: 0, why: 'spared' });

describe('whoever has just landed from a drop', () => {
  it.each(['vieira', 'fire'] as const)('is not hit by the %s that warned just before the fall or during it', (trick) => {
    expect(hitWith(landing(), trick, RELIEF.fallTicks + 12)).toEqual([outcome(trick, false)]);
  });

  it.each(['vieira', 'fire'] as const)('is hit all the same by the %s that had warned for twenty ticks before the fall', (trick) => {
    expect(hitWith(landing(), trick, RELIEF.fallTicks + 25)).toEqual([outcome(trick, true)]);
  });

  it.each([
    [TRICK_LIMITS.afterFallTicks - 2, false],
    [TRICK_LIMITS.afterFallTicks - 1, true],
  ])('has twenty ticks to jump: after %d more ticks a hit lands is %s', (waited, isHit) => {
    const arena = landing();
    arena.run(IDLE, waited);
    expect(hitWith(arena, 'vieira', 25)).toEqual([outcome('vieira', isHit)]);
  });

  it('gets the same twenty ticks when coming out of the water', () => {
    const arena = onTheEdge();
    const [, { x, z }] = arena.state.players;
    arena.state.players[1].fall = { into: 'stream', ticksLeft: 10, toX: x - 1, toZ: z };
    arena.run(IDLE, 10);
    expect(arena.state.players[1].fall).toBeNull();
    expect(hitWith(arena, 'vieira', 24)).toEqual([outcome('vieira', false)]);
  });
});
