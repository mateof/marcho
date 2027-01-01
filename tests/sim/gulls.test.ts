import { describe, expect, it } from 'vitest';
import { createBot, seatInputs } from '../../src/sim/ai/bots';
import { observe } from '../../src/sim/ai/view';
import { lengthOf } from '../../src/sim/math';
import { stepGulls } from '../../src/sim/gulls';
import { createMatch, skipOverview, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { GULLS, LOOKOUT, MATCH, MAZE, PLAYER, TICK_RATE } from '../../src/sim/tuning';
import { DIFFICULTIES, type Difficulty, type GullFrequency, type Level, type MatchState, type PlayerInput, type PlayerState } from '../../src/sim/types';
import { keepInsideWalls } from '../../src/sim/walls';
import { type Arena, arenaWith, EASTWARDS, JUMPING, STILL, WESTWARDS } from '../support/arena';

const REACTION = 0.35 * TICK_RATE;
const NORTHWARDS: PlayerInput = { ...STILL, z: WESTWARDS.x };
const ACTING: PlayerInput = { ...STILL, act: true };

function callGull({ state }: Arena): void {
  state.sky.passesLeft = 1;
  state.sky.nextAt = state.tick + 1;
}

function untilFixed(arena: Arena): void {
  callGull(arena);
  arena.run(EASTWARDS, GULLS.followTicks + 1);
  expect(arena.state.gulls[0].phase).toBe('fixed');
}

function untilStained(arena: Arena): void {
  untilFixed(arena);
  expect(arena.run(EASTWARDS, landing(arena.level.difficulty))).toContainEqual({ type: 'splat', player: 0 });
}

function landing(difficulty: Difficulty): number {
  return GULLS.fixedTicks[difficulty] + GULLS.fallTicks;
}

function warningsOf(level: Level, players: number, gulls?: GullFrequency): { tick: number; player: number }[] {
  const state = createMatch(level, { players, round: level.round, gulls });
  skipOverview(state);
  const warnings: { tick: number; player: number }[] = [];
  while (!state.over) {
    stepMatch(level, state, []);
    for (const event of state.events) if (event.type === 'gullWarns') warnings.push({ tick: state.tick, player: event.player });
  }
  return warnings;
}

function passesOf(level: Level): number[] {
  const state = createMatch(level, { players: 1, round: level.round });
  state.tick = 0;
  const ticks: number[] = [];
  while (state.sky.passesLeft > 0) {
    const { passesLeft } = state.sky;
    stepMatch(level, state, []);
    if (state.sky.passesLeft < passesLeft) ticks.push(state.tick);
  }
  return ticks;
}

describe('the calendar of the gulls', () => {
  it('sends every pass to all the players at the same moment, so no seat has an advantage', () => {
    for (let seed = 4; seed <= 11; seed++) {
      const warnings = warningsOf(generateLevel('normal', seed, 0), 4);
      const ticks = [...new Set(warnings.map(({ tick }) => tick))];
      expect(ticks).toHaveLength(GULLS.calendar.common.passes);
      for (const tick of ticks) expect(warnings.filter((warning) => warning.tick === tick).map(({ player }) => player)).toEqual([0, 1, 2, 3]);
    }
  });

  it('leaves the first 20 seconds in peace and about 25 between passes, the same for the same seed', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const level = generateLevel('normal', seed, 0);
      const ticks = passesOf(level);
      expect(ticks[0]).toBeGreaterThanOrEqual(20 * TICK_RATE);
      expect(ticks[0]).toBeLessThanOrEqual(24 * TICK_RATE);
      ticks.slice(1).forEach((tick, index) => expect(Math.abs(tick - ticks[index] - 25 * TICK_RATE)).toBeLessThanOrEqual(2 * TICK_RATE));
      expect(passesOf(level)).toEqual(ticks);
    }
  });

  it('changes with the seed, so that nobody learns it by heart', () => {
    const calendars = Array.from({ length: 20 }, (_, seed) => passesOf(generateLevel('normal', seed + 1, 0)).join());
    expect(new Set(calendars).size).toBe(calendars.length);
  });

  it('has none in the first race of all on easy, and some from the second on', () => {
    expect(warningsOf(generateLevel('easy', 3, 0), 2)).toEqual([]);
    expect(warningsOf(generateLevel('easy', 3, 1), 2).length).toBeGreaterThan(0);
  });

  it('can be thinned out or emptied for the maps with fewer gulls', () => {
    const level = generateLevel('normal', 3, 0);
    const [none, rare, common] = (['none', 'rare', 'common'] as const).map((gulls) => warningsOf(level, 1, gulls).length);
    expect(none).toBe(0);
    expect(rare).toBeGreaterThan(0);
    expect(rare).toBeLessThan(common);
  });

  it('is over as soon as somebody gets out, even for the gull already aiming', () => {
    const level = generateLevel('normal', 3, 0);
    const state = createMatch(level, { players: 2 });
    state.tick = 0;
    state.sky.nextAt = 1;
    for (let tick = 0; tick < 20; tick++) stepMatch(level, state, []);
    expect(state.gulls.map(({ phase }) => phase)).toEqual(['following', 'following']);
    state.players[1].mode = 'out';
    stepMatch(level, state, []);
    expect(state.events).toContainEqual({ type: 'gullLeaves', player: 0 });
    for (let tick = 0; tick < MATCH.courtesyTicks * 2; tick++) {
      stepMatch(level, state, []);
      expect(state.events.filter(({ type }) => type === 'gullWarns' || type === 'splat')).toEqual([]);
    }
  });
});

describe('the shadow of a gull', () => {
  it('goes ahead of the player without a jolt, then stays put until it falls', () => {
    const arena = arenaWith(null);
    callGull(arena);
    arena.run(EASTWARDS, 1);
    const [gull] = arena.state.gulls;
    for (let tick = 0; tick < GULLS.followTicks; tick++) {
      const { x } = gull;
      arena.run(EASTWARDS, 1);
      expect(Math.abs(gull.x - x)).toBeLessThan(0.6);
    }
    const { x, z } = gull;
    for (let tick = 0; tick < landing('normal') - 1; tick++) {
      arena.run(WESTWARDS, 1);
      expect(gull).toMatchObject({ x, z });
    }
  });

  it.each(DIFFICULTIES)('hits on %s whoever runs on as if nothing, jumping or not', (difficulty) => {
    for (const jumpAt of [null, 0, 10, 20, 30]) {
      const arena = arenaWith(null, 0, difficulty);
      untilFixed(arena);
      const events = Array.from({ length: landing(difficulty) }, (_, tick) => arena.run({ ...EASTWARDS, jump: tick === jumpAt }, 1)).flat();
      expect(events, `jump at ${jumpAt}`).toContainEqual({ type: 'splat', player: 0 });
    }
  });

  it.each(DIFFICULTIES)('always misses on %s whoever brakes, turns or goes back within a human reaction', (difficulty) => {
    for (const dodge of [STILL, NORTHWARDS, WESTWARDS]) {
      for (let reaction = 0; reaction <= REACTION; reaction++) {
        const arena = arenaWith(null, 0, difficulty);
        untilFixed(arena);
        const events = [...arena.run(EASTWARDS, reaction), ...arena.run(dodge, landing(difficulty) - reaction)];
        expect(events, `after ${reaction} ticks`).toContainEqual({ type: 'gullMisses', player: 0 });
        expect(arena.player.stainTicks).toBe(0);
      }
    }
  });

  it('stays inside the walls when the corridor ends before the place it was going to', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const level = generateLevel('normal', seed, 1);
      const state = createMatch(level, { players: 3 });
      const seats = [0, 1, 2].map((seat) => createBot(level, 'normal', seat));
      skipOverview(state);
      while (!state.over) {
        stepMatch(level, state, seatInputs(level, state, seats, STILL));
        for (const { phase, x, z } of state.gulls) {
          if (phase !== 'fixed') continue;
          const spot = { x, z };
          keepInsideWalls(level, spot, PLAYER.radius);
          expect(lengthOf(spot.x - x, spot.z - z)).toBeLessThan(1e-9);
        }
      }
    }
  });
});

describe('whoever a gull hits', () => {
  it('keeps walking slower for two seconds without ever stopping, and is clean and at full speed afterwards', () => {
    const arena = arenaWith(null);
    const { player, run } = arena;
    untilStained(arena);
    expect(player.stainTicks).toBe(2 * TICK_RATE);
    run(EASTWARDS, 20);
    for (let tick = 20; tick < 2 * TICK_RATE - 1; tick++) {
      expect(run(EASTWARDS, 1)).toEqual([]);
      expect(player.vx).toBeCloseTo(PLAYER.speed * GULLS.stainedPace);
      expect(player.mode).toBe('running');
    }
    expect(run(EASTWARDS, 1)).toEqual([{ type: 'cleaned', player: 0 }]);
    run(EASTWARDS, 10);
    expect(player.vx).toBeCloseTo(PLAYER.speed);
  });

  it('loses less than a stun does, so one gull does not decide a race', () => {
    const lost = 2 * TICK_RATE * (1 - GULLS.stainedPace);
    expect(GULLS.stainedPace).toBeGreaterThanOrEqual(0.55);
    expect(GULLS.stainedPace).toBeLessThanOrEqual(0.7);
    expect(lost / TICK_RATE).toBeLessThan(1);
  });

  it('can still jump and use what they carry while they wipe themselves', () => {
    const arena = arenaWith(null);
    const { player, state, run } = arena;
    untilStained(arena);
    expect(run(JUMPING, 1)).toContainEqual({ type: 'jump', player: 0 });
    Object.assign(player, { armed: true, carries: 'chestnut' });
    Object.assign(state.chaser, { x: player.x + 3, z: player.z });
    expect(run(ACTING, 1)).toContainEqual({ type: 'chaserDefeated', player: 0 });
    expect(player.stainTicks).toBeGreaterThan(0);
  });
});

describe('a gull leaves in peace', () => {
  type Trouble = [string, (arena: Arena, player: PlayerState) => void];
  const busy: Trouble[] = [
    ['stunned', (_, player) => Object.assign(player, { mode: 'stunned', modeTicks: 200 })],
    ['pulled back by the thread', (_, player) => Object.assign(player, { mode: 'reeled', modeTicks: 200, reelTicks: 200, reelPath: [player.knot] })],
    ['held', (_, player) => Object.assign(player, { mode: 'stunned', modeTicks: 200, heldBy: 0 })],
    ['protected', (_, player) => Object.assign(player, { shieldTicks: 200 })],
    ['bitten', (_, player) => Object.assign(player, { bittenTicks: 200 })],
    ['still stained', (_, player) => Object.assign(player, { stainTicks: 200 })],
    ['in the respite of a trick', (_, player) => Object.assign(player, { guardTicks: 200 })],
    ...(['drizzled', 'scalded', 'seated', 'inked'] as const).map((effect): Trouble => [effect, (_, { effects }) => Object.assign(effects, { [effect]: 200 })]),
    ['looking out from a viewpoint', (_, player) => Object.assign(player, { lookoutTicks: LOOKOUT.viewTicks })],
    ['dancing in a truce', ({ state }) => state.truces.push({ helper: null, x: 0, z: 0, radius: 50, endsAt: 9999 })],
    ['chased', ({ state }) => Object.assign(state.chaser, { mode: 'warning', modeTicks: 999, target: 0 })],
  ];

  it.each(busy)('whoever is %s, and that pass is lost', (_, makeBusy) => {
    const arena = arenaWith(null);
    arena.run(STILL, 1);
    makeBusy(arena, arena.player);
    callGull(arena);
    expect(arena.run(STILL, 1).filter(({ type }) => type === 'gullWarns')).toEqual([]);
    expect(arena.state.sky.passesLeft).toBe(0);
  });

  it.each(busy)('whoever ends up %s while the shadow follows them', (_, makeBusy) => {
    const arena = arenaWith(null);
    callGull(arena);
    arena.run(STILL, 10);
    makeBusy(arena, arena.player);
    expect(arena.run(STILL, 1)).toContainEqual({ type: 'gullLeaves', player: 0 });
  });

  describe.each(['fixed', 'falling'] as const)('without hitting, once %s,', (phase) => {
    it.each(busy)('whoever ends up %s under the shadow', (_, makeBusy) => {
      const arena = arenaWith(null);
      callGull(arena);
      arena.run(STILL, GULLS.followTicks + 1 + (phase === 'falling' ? GULLS.fixedTicks.normal : 0));
      expect(arena.state.gulls[0].phase).toBe(phase);
      makeBusy(arena, arena.player);
      const events = arena.run(STILL, landing('normal'));
      expect(events).toContainEqual({ type: 'gullMisses', player: 0 });
      expect(events.filter(({ type }) => type === 'splat')).toEqual([]);
    });
  });

  it('whoever has a neighbour on the move two cells away or less', () => {
    for (const [cells, isAttacked] of [[-2, false], [1, false], [2, false], [3, true]] as const) {
      const { level, state, player } = arenaWith(null);
      player.x += 4 * MAZE.cell;
      state.movers = [{ hazard: 0, x: player.x + cells * MAZE.cell, z: player.z, facingX: 1, facingZ: 0, isActive: true }];
      state.sky.passesLeft = 1;
      state.sky.nextAt = state.tick;
      stepGulls(level, state);
      expect(state.events.some(({ type }) => type === 'gullWarns'), `${cells} cells`).toBe(isAttacked);
    }
  });

  it('whoever is two cells or less from a hazard, or would be when it fell', () => {
    for (const [cells, isAttacked] of [[-2, false], [-1, false], [2, false], [3, true]] as const) {
      const arena = arenaWith('gate', 0);
      arena.player.x = arena.hazardX + cells * MAZE.cell;
      callGull(arena);
      expect(arena.run(STILL, 1).some(({ type }) => type === 'gullWarns'), `${cells} cells`).toBe(isAttacked);
    }
    const arena = arenaWith('gate', 0);
    arena.player.x = arena.hazardX - 3.4 * MAZE.cell;
    callGull(arena);
    const events = arena.run({ ...EASTWARDS, x: 51 }, GULLS.followTicks + 1);
    expect(events).toContainEqual({ type: 'gullLeaves', player: 0 });
    expect(events.filter(({ type }) => type === 'gullFixes')).toEqual([]);
  });
});

describe('rivals and gulls', () => {
  it('know nothing of a shadow until it is fixed within their sight', () => {
    const { level, state, player } = arenaWith(null);
    const [gull] = state.gulls;
    Object.assign(gull, { phase: 'following', x: player.x, z: player.z });
    expect(observe(level, state, 0).shadow).toBeNull();
    gull.phase = 'fixed';
    expect(observe(level, state, 0).shadow).toEqual({ x: player.x, z: player.z });
    gull.x += 30;
    expect(observe(level, state, 0).shadow).toBeNull();
  });

  it('get hit less the better they play, and are stained like anybody else', () => {
    const shareHit = DIFFICULTIES.map((skill) => {
      let landed = 0;
      let hits = 0;
      for (let seed = 1; seed <= 24; seed++) {
        const level = generateLevel('normal', seed, seed % 6);
        const state: MatchState = createMatch(level, { players: 3, round: level.round });
        const seats = [0, 1, 2].map((seat) => createBot(level, skill, seat));
        skipOverview(state);
        while (!state.over) {
          stepMatch(level, state, seatInputs(level, state, seats, STILL));
          for (const event of state.events) {
            if (event.type === 'gullMisses') landed += 1;
            if (event.type !== 'splat') continue;
            landed += 1;
            hits += 1;
            expect(state.players[event.player]).toMatchObject({ mode: 'running', shieldTicks: 0, heldBy: null, stainTicks: GULLS.stainTicks });
          }
        }
      }
      return hits / landed;
    });
    const [easy, normal, hard] = shareHit;
    expect(easy).toBeGreaterThan(normal);
    expect(normal).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(0);
  });
});
