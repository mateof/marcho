import { describe, expect, it } from 'vitest';
import { castFor } from '../../src/sim/cast';
import { createBot, seatInputs } from '../../src/sim/ai/bots';
import { fingerprint } from '../../src/sim/fingerprint';
import { createMatch, phaseOf, skipOverview, standingsOf, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { MATCH, PLAYER, RULES, TICK_RATE } from '../../src/sim/tuning';
import type { MatchState } from '../../src/sim/types';
import { arenaWith, EASTWARDS, startAt, STILL } from '../support/arena';

describe('the start', () => {
  it('shows the whole maze, drops, counts down and only then listens to the players', () => {
    const level = generateLevel('normal', 1);
    const state = createMatch(level, { players: 1 });
    const { x } = state.players[0];
    const phases = new Map<string, number>();
    while (phaseOf(state) !== 'race') {
      phases.set(phaseOf(state), (phases.get(phaseOf(state)) ?? 0) + 1);
      stepMatch(level, state, [EASTWARDS]);
    }
    expect([...phases]).toEqual([
      ['overview', RULES.normal.overviewTicks],
      ['descent', MATCH.descentTicks],
      ['countdown', MATCH.countdownTicks],
    ]);
    expect(state.events).toEqual([{ type: 'go' }]);
    expect(state.players[0].x - x).toBeLessThan(PLAYER.speed);
  });

  it('already has the chestnuts in place while the whole maze is on show', () => {
    const { tick, weapons } = createMatch(generateLevel('normal', 1), { players: 1 });
    expect(weapons.every(({ readyAt }) => readyAt <= tick)).toBe(true);
  });

  it('ignores a button held since the countdown until it is pressed again', () => {
    const level = generateLevel('normal', 1);
    const state = createMatch(level, { players: 1 });
    skipOverview(state);
    const held = { ...STILL, jump: true, act: true };
    while (state.tick < 10) {
      stepMatch(level, state, [held]);
      expect(state.events.filter(({ type }) => type !== 'go')).toEqual([]);
    }
    stepMatch(level, state, [STILL]);
    stepMatch(level, state, [held]);
    expect(state.events.map(({ type }) => type)).toEqual(['jump', 'gesture']);
  });

  it('takes any round as a whole number from zero', () => {
    for (const [asked, round] of [[-1, 0], [-7.5, 0], [1.9, 1], [NaN, 0]]) {
      const level = generateLevel('normal', 1, round);
      expect(castFor('normal', asked)).toEqual(castFor('normal', round));
      expect(generateLevel('normal', 1, asked)).toEqual(level);
      expect(createMatch(level, { players: 4, round: asked })).toEqual(createMatch(level, { players: 4, round }));
    }
  });

  it('can skip the overview but not the countdown', () => {
    const state = createMatch(generateLevel('normal', 1), { players: 1 });
    skipOverview(state);
    expect(phaseOf(state)).toBe('descent');
  });

  it('gives each player another spot of the ring in the next round, all as far from the centre', () => {
    const level = generateLevel('normal', 1);
    const spots = [0, 1, 2, 3].map((round) => createMatch(level, { players: 4, round }).players);
    expect(new Set(spots.map(([first]) => `${first.x},${first.z}`)).size).toBe(4);
    for (const { x, z } of spots.flat()) expect(Math.abs(x) + Math.abs(z)).toBeCloseTo(PLAYER.startRing);
  });
});

describe('the end', () => {
  it('gives the others 20 seconds once somebody is out', () => {
    const level = arenaWith(null).level;
    const state = startAt(level, 2);
    let finishedAt = 0;
    while (!state.over) {
      stepMatch(level, state, [EASTWARDS, STILL]);
      if (state.events.some(({ type }) => type === 'finish')) finishedAt = state.tick;
    }
    expect(state.tick - finishedAt).toBe(MATCH.courtesyTicks);
    expect(standingsOf(level, state).map(({ player, place }) => [player, place])).toEqual([[0, 1], [1, 2]]);
  });

  const raceFrom = (tick: number, courtesyTicks: number, departures: readonly number[]): MatchState => {
    const { level } = arenaWith(null);
    const state = createMatch(level, { players: departures.length, courtesyTicks });
    const { x, z } = state.players[0];
    state.players.forEach((player) => Object.assign(player, { x, z }));
    state.tick = tick;
    while (!state.over) stepMatch(level, state, departures.map((departure) => (state.tick >= departure ? EASTWARDS : STILL)));
    return state;
  };

  it.each([30, 60])('gives the others %i seconds when that is what was chosen, and a second one out does not start them again', (seconds) => {
    const { tick, players } = raceFrom(0, seconds * TICK_RATE, [0, 200, Infinity]);
    const [first, second, last] = players.map(({ finishedAt }) => finishedAt);
    expect(second).toBeGreaterThan(first!);
    expect(last).toBeNull();
    expect(tick - first!).toBe(seconds * TICK_RATE);
  });

  it('ends at once when everybody is out', () => {
    const { tick, players } = raceFrom(0, 3600, [0, 100]);
    expect(tick).toBe(players[1].finishedAt);
  });

  it('lets out whoever crosses in the last tick of the last call, and nobody one tick later', () => {
    const [first, second] = raceFrom(0, 3600, [0, 100]).players.map(({ finishedAt }) => finishedAt!);
    expect(raceFrom(0, second - first, [0, 100]).players[1].finishedAt).toBe(second);
    expect(raceFrom(0, second - first - 1, [0, 100]).players[1].finishedAt).toBeNull();
  });

  it('keeps the general limit when it comes before the end of the last call', () => {
    const { tick, players } = raceFrom(MATCH.limitTicks - 1500, 3600, [0, Infinity]);
    expect(players[0].finishedAt).toBeGreaterThan(MATCH.limitTicks - 1500);
    expect(tick).toBe(MATCH.limitTicks);
  });

  it('stops at the time limit and ranks by the cells left to an exit', () => {
    const { level } = arenaWith(null);
    const state = startAt(level, 2);
    state.tick = MATCH.limitTicks - 100;
    while (!state.over) stepMatch(level, state, [STILL, EASTWARDS]);
    expect(state.tick).toBe(MATCH.limitTicks);
    const [first, second] = standingsOf(level, state);
    expect(first).toMatchObject({ player: 1, place: 1, finishedAt: null });
    expect(second.cellsLeft).toBeGreaterThan(first.cellsLeft);
  });
});

it.each([0, 1, 2])('carries on the same after the state travels as JSON, with the cast of round %i', (round) => {
  const level = generateLevel('normal', 9, round);
  const bots = [0, 1, 2].map((seat) => createBot(level, 'normal', seat));
  const seats = JSON.parse(JSON.stringify(bots)) as typeof bots;
  const state = createMatch(level, { players: 3 });
  skipOverview(state);
  const play = (current: MatchState, minds: typeof bots, ticks: number): void => {
    for (let tick = 0; tick < ticks; tick++) stepMatch(level, current, seatInputs(level, current, minds, STILL));
  };
  play(state, bots, 900);
  const copy = JSON.parse(JSON.stringify(state)) as MatchState;
  const minds = JSON.parse(JSON.stringify(bots)) as typeof bots;
  expect(seats).not.toEqual(minds);
  play(state, bots, 900);
  play(copy, minds, 900);
  expect(fingerprint(copy)).toBe(fingerprint(state));
});

it('gives the same fingerprint before and after JSON at any moment of a race', () => {
  const level = generateLevel('normal', 2, 1);
  const seats = [0, 1, 2, 3].map((seat) => createBot(level, 'normal', seat));
  const state = createMatch(level, { players: 4 });
  skipOverview(state);
  while (!state.over) {
    stepMatch(level, state, seatInputs(level, state, seats, STILL));
    if (state.tick % 20 === 0) expect(fingerprint(JSON.parse(JSON.stringify(state)) as MatchState), `tick ${state.tick}`).toBe(fingerprint(state));
  }
});
