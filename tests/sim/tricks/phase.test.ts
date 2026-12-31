import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBot, seatInputs } from '../../../src/sim/ai/bots';
import { decide } from '../../../src/sim/ai/driver';
import { RIDE_PLAYS } from '../../../src/sim/ai/rides';
import { TRICK_PLAYS } from '../../../src/sim/ai/tricks';
import { observe } from '../../../src/sim/ai/view';
import { fingerprint } from '../../../src/sim/fingerprint';
import { createMatch, skipOverview, stepMatch } from '../../../src/sim/match';
import { generateLevel } from '../../../src/sim/maze/generate';
import { isExposed } from '../../../src/sim/setbacks';
import { RIDES } from '../../../src/sim/slides';
import { ITEM_MOVES, type Move, NO_TRICKS } from '../../../src/sim/tricks';
import { ITEM_IDS } from '../../../src/sim/tricks/types';
import { GULLS } from '../../../src/sim/tuning';
import type { Level, MatchState, PlayerInput } from '../../../src/sim/types';
import { runRace } from '../../../tools/balance/race';
import { arenaWith, EASTWARDS, STILL } from '../../support/arena';
import { ALL_TRICKS, bodyAt, trickArena } from '../../support/trickArena';

const ACTING: PlayerInput = { ...STILL, act: true };
const USING: PlayerInput = { ...STILL, item: true };
const inkEverybody: Move = (_level, state, index) =>
  state.players.flatMap((_, victim) => (victim === index ? [] : [{ victim, by: index, trick: 'tinta' as const, distance: 1 }]));

const moves = { ...ITEM_MOVES };
const plays = [...TRICK_PLAYS];

beforeEach(() => {
  for (const id of ITEM_IDS) delete ITEM_MOVES[id];
  TRICK_PLAYS.length = 0;
});

afterEach(() => {
  Object.assign(ITEM_MOVES, moves);
  TRICK_PLAYS.splice(0, Infinity, ...plays);
  vi.restoreAllMocks();
});

describe('the buttons', () => {
  it('spend the item in the hand with either of them, once for each press', () => {
    for (const press of [ACTING, USING]) {
      ITEM_MOVES.pemento = () => [];
      const { state, run } = trickArena(1);
      state.players[0].item = 'pemento';
      expect(run([press], 1)).toEqual([{ type: 'itemUsed', player: 0, item: 'pemento' }]);
      expect(state.players[0].item).toBeNull();
      state.players[0].item = 'pemento';
      expect(run([press], 5)).toEqual([]);
    }
  });

  it('keep the item when it finds nobody, and only the use button makes a gesture', () => {
    ITEM_MOVES.herbas = () => null;
    const { state, run } = trickArena(1);
    state.players[0].item = 'herbas';
    expect(run([ACTING], 1)).toEqual([{ type: 'gesture', player: 0 }]);
    run([STILL], 1);
    expect(run([USING], 1)).toEqual([]);
    expect(state.players[0].item).toBe('herbas');
  });

  it('ask once when both are pressed together', () => {
    const move = vi.fn(() => null);
    ITEM_MOVES.pemento = move;
    const { state, run } = trickArena(1);
    state.players[0].item = 'pemento';
    expect(run([{ ...STILL, act: true, item: true }], 1)).toEqual([{ type: 'gesture', player: 0 }]);
    expect(move).toHaveBeenCalledTimes(1);
  });

  it('throw the chestnut at the chaser before spending the item, unless it was the button of the item', () => {
    ITEM_MOVES.pemento = () => [];
    for (const [press, item, armed] of [[ACTING, 'pemento', false], [USING, null, true]] as const) {
      const { state, run } = trickArena(1);
      const [player] = state.players;
      Object.assign(player, { item: 'pemento', armed: true, carries: 'chestnut' });
      Object.assign(state.chaser, { x: player.x + 2, z: player.z, mode: 'sitting', modeTicks: 100 });
      run([press], 1);
      expect(player).toMatchObject({ item, armed });
    }
  });

  it('greet Herminia and keep the item, even pressing both', () => {
    ITEM_MOVES.pemento = () => [];
    const { state, run, placeAt } = trickArena(1, ALL_TRICKS, 'greeting');
    placeAt(0, 5);
    state.players[0].item = 'pemento';
    expect(run([{ ...ACTING, item: true }], 1)).toContainEqual({ type: 'greet', player: 0, hazard: 0 });
    expect(state.players[0].item).toBe('pemento');
  });

  it('do nothing new when the race has no tricks', () => {
    ITEM_MOVES.pemento = () => [];
    const { state, run } = trickArena(1, NO_TRICKS);
    expect(state.tricks).toBeNull();
    state.players[0].item = 'pemento';
    expect(run([USING], 1)).toEqual([]);
    expect(run([ACTING], 1)).toEqual([{ type: 'gesture', player: 0 }]);
    expect(state.players[0].item).toBe('pemento');
  });

  it('held before the start do not count as a press', () => {
    ITEM_MOVES.pemento = () => [];
    const { state, run } = trickArena(1);
    state.tick = -3;
    state.players[0].item = 'pemento';
    run([USING], 6);
    expect(state.players[0].item).toBe('pemento');
  });
});

describe('a trick on everybody', () => {
  it('waits twelve seconds after the last one, whoever used it, without being spent', () => {
    ITEM_MOVES.tinta = inkEverybody;
    ITEM_MOVES.orballo = () => [];
    const { state, run } = trickArena(2);
    state.players[0].item = 'tinta';
    state.players[1].item = 'orballo';
    expect(run([USING, STILL], 1)).toContainEqual({ type: 'trick', player: 1, trick: 'tinta', by: 0 });
    run([STILL, STILL], 718);
    expect(run([STILL, USING], 1)).toContainEqual({ type: 'itemWaits', player: 1, item: 'orballo' });
    run([STILL, STILL], 1);
    expect(run([STILL, USING], 1)).toContainEqual({ type: 'itemUsed', player: 1, item: 'orballo' });
  });

  it('waits for the first ten seconds of the race', () => {
    ITEM_MOVES.tinta = inkEverybody;
    const { state, run } = trickArena(2);
    state.tick = 500;
    state.players[0].item = 'tinta';
    run([USING, STILL], 1);
    expect(state.players[0].item).toBe('tinta');
  });
});

describe('the seats', () => {
  function endOf(level: Level, order: readonly number[], tick: number): string[] {
    const { state } = trickArena(4);
    state.tick = tick;
    const spots = [0, 0.4, 0.8, 1.2];
    const seats = order.map((person) => {
      const player = structuredClone(state.players[person]);
      return { ...player, x: spots[person] + 12.8, z: 0, item: person < 2 ? ('tinta' as const) : ('vieira' as const) };
    });
    state.players = seats;
    for (let ticks = 0; ticks < 90; ticks++) stepMatch(level, state, seats.map(() => (ticks === 0 ? { ...EASTWARDS, item: true } : EASTWARDS)));
    return order.map((_, person) => fingerprint({ ...state.players[order.indexOf(person)] } as unknown as MatchState));
  }

  it('do not decide anything: the same four players end the same in any order', () => {
    ITEM_MOVES.tinta = inkEverybody;
    ITEM_MOVES.vieira = (_level, state, index) =>
      state.players.flatMap((other, victim) =>
        victim === index ? [] : [{ victim, by: index, trick: 'vieira' as const, distance: Math.abs(other.x - state.players[index].x) }],
      );
    const { level } = trickArena(4);
    for (let tick = 700; tick < 708; tick++) {
      const expected = endOf(level, [0, 1, 2, 3], tick);
      for (const order of [[3, 2, 1, 0], [1, 0, 3, 2], [2, 3, 0, 1]]) expect(endOf(level, order, tick), `${order} at ${tick}`).toEqual(expected);
    }
  });
});

describe('a player on a slide', () => {
  const ON_A_SLIDE = { slide: 0, along: 0, lane: 0, speed: 0 };

  it('is moved by the slide, exposed to nothing and without hands', () => {
    ITEM_MOVES.pemento = () => [];
    const keepSliding = vi.spyOn(RIDES, 'keepSliding').mockImplementation(() => {});
    const { state, run } = trickArena(1);
    const [player] = state.players;
    Object.assign(player, { slide: ON_A_SLIDE, item: 'pemento' });
    const { x } = player;
    run([{ ...EASTWARDS, act: true, item: true }], 5);
    expect(keepSliding).toHaveBeenCalledTimes(5);
    expect(isExposed(player)).toBe(false);
    expect(player).toMatchObject({ x, item: 'pemento' });
  });

  it('starts from a step of their own, with the place they come from', () => {
    const startsSliding = vi.spyOn(RIDES, 'startsSliding').mockReturnValue(true);
    const { level, state, run } = trickArena(1);
    const { x, z } = state.players[0];
    run([EASTWARDS], 1);
    expect(startsSliding).toHaveBeenCalledWith(level, state, 0, x, z);
  });

  it('is driven by the slide when it is a rival', () => {
    vi.spyOn(RIDE_PLAYS, 'slide').mockReturnValue(EASTWARDS);
    const { level, state } = trickArena(1);
    state.players[0].slide = ON_A_SLIDE;
    expect(decide(createBot(level, 'normal', 0), observe(level, state, 0))).toBe(EASTWARDS);
  });
});

it('the turbos are met once a tick, after the effects wear off, so that a new one lasts whole', () => {
  vi.spyOn(RIDES, 'meetTurbos').mockImplementationOnce((_level, { players }) => {
    players[0].effects.rush = 90;
  });
  const { state, run } = trickArena(1);
  run([STILL], 1);
  expect(state.players[0].effects.rush).toBe(90);
});

it('an umbrella takes what the gull drops, and flips', () => {
  const { state, player, run } = arenaWith(null);
  player.x = 9;
  player.effects.umbrella = 700;
  Object.assign(state.gulls[0], { phase: 'falling', ticksLeft: 1, x: player.x, z: player.z });
  const events = run(STILL, 1);
  expect(events).toContainEqual({ type: 'umbrellaFlips', player: 0, trick: 'gull' });
  expect(events).not.toContainEqual({ type: 'splat', player: 0 });
  expect(player).toMatchObject({ stainTicks: 0 });
  expect(player.effects.umbrella).toBe(0);
  Object.assign(state.gulls[0], { phase: 'falling', ticksLeft: 1, x: player.x, z: player.z });
  run(STILL, 1);
  expect(player.stainTicks).toBe(GULLS.stainTicks);
});

describe('what a rival knows of the tricks', () => {
  it('is nothing without them, and otherwise only who and what is in sight', () => {
    const { level, state, placeAt } = trickArena(4);
    placeAt(1, 5);
    placeAt(2, 10);
    state.players[3].mode = 'out';
    const { x, z } = state.players[0];
    const body = bodyAt(x, z);
    state.tricks!.bodies.push(body, { ...body, id: 1, x: x + 30 });
    const seen = observe(level, state, 0).tricks!;
    expect(seen.rivals.map(({ seat }) => seat)).toEqual([1]);
    expect(seen.bodies.map(({ id }) => id)).toEqual([0]);
    expect(observe(level, trickArena(2, NO_TRICKS).state, 0).tricks).toBeNull();
  });

  it('changes what it does only through its plays, and only with tricks', () => {
    TRICK_PLAYS.push((_mind, _view, _tricks, input) => ({ ...input, item: true }));
    const decideWith = (rules: typeof ALL_TRICKS): PlayerInput => {
      const { level, state } = trickArena(1, rules);
      return decide(createBot(level, 'normal', 0), observe(level, state, 0));
    };
    expect(decideWith(ALL_TRICKS).item).toBe(true);
    expect(decideWith(NO_TRICKS).item).toBe(false);
  });
});

it('the rules alone change no race until somebody has a trick to play', () => {
  const level = generateLevel('normal', 4, 1);
  const race = (rules?: typeof ALL_TRICKS): string => {
    const { state } = runRace(level, ['easy', 'normal', 'hard'], rules);
    return JSON.stringify({ ...state, tricks: null, players: state.players.map((player) => ({ ...player, item: null })) });
  };
  expect(race(ALL_TRICKS)).toBe(race());
});

it('the fingerprint tells apart every new part of the state, and forgets the ones that are not in use', () => {
  const { level, state } = trickArena(1, NO_TRICKS);
  const before = fingerprint(state);
  const [player] = state.players;
  const { item, itemHeld, effects, guardTicks, slide, ...old } = player;
  expect(fingerprint({ ...state, players: [old as typeof player] })).toBe(before);
  const changes: Partial<typeof player>[] = [{ item: 'allo' }, { itemHeld: true }, { effects: { ...effects, rush: 1 } }, { guardTicks: 1 }, { slide: { slide: 0, along: 0, lane: 0, speed: 0 } }];
  for (const change of changes) expect(fingerprint({ ...state, players: [{ ...player, ...change }] }), JSON.stringify(change)).not.toBe(before);
  const { tricks, ...oldRace } = state;
  expect(tricks).toBeNull();
  expect(fingerprint(oldRace as MatchState)).toBe(before);
  expect(fingerprint({ ...state, tricks: trickArena(1).state.tricks })).not.toBe(before);
  const { slides, turbos, ...plain } = level;
  expect(fingerprint(plain as Level)).toBe(fingerprint(level));
  expect(fingerprint({ ...level, slides: [{ kind: 'park', path: [0, 1] }] })).not.toBe(fingerprint(level));
  expect(fingerprint({ ...level, turbos: [{ cell: 0, x: 0, z: 0 }] })).not.toBe(fingerprint(level));
});

it('a race with tricks carries on the same after travelling as JSON', () => {
  ITEM_MOVES.tinta = inkEverybody;
  TRICK_PLAYS.push((_mind, view, _tricks, input) => ({ ...input, item: view.tick % 200 === 0 }));
  const level = generateLevel('normal', 9, 1);
  const bots = [0, 1, 2].map((seat) => createBot(level, 'normal', seat));
  const state = createMatch(level, { players: 3, rules: ALL_TRICKS });
  for (const player of state.players) player.item = 'tinta';
  skipOverview(state);
  const play = (current: MatchState, minds: typeof bots, ticks: number): void => {
    for (let tick = 0; tick < ticks; tick++) stepMatch(level, current, seatInputs(level, current, minds, STILL));
  };
  play(state, bots, 1000);
  expect(state.tricks!.hits.length).toBeGreaterThan(0);
  const copy = JSON.parse(JSON.stringify(state)) as MatchState;
  const minds = JSON.parse(JSON.stringify(bots)) as typeof bots;
  play(state, bots, 1500);
  play(copy, minds, 1500);
  expect(fingerprint(copy)).toBe(fingerprint(state));
});
