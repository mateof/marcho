import { describe, expect, it } from 'vitest';
import { decide } from '../../../src/sim/ai/driver';
import { createMind } from '../../../src/sim/ai/mind';
import { observe } from '../../../src/sim/ai/view';
import { createMatch, stepMatch } from '../../../src/sim/match';
import { generateLevel } from '../../../src/sim/maze/generate';
import { EAST, SOUTH } from '../../../src/sim/maze/grid';
import { paceOf } from '../../../src/sim/neighbours';
import { freeLanesAt, placeOnSlide, seatOn, type SlideKind } from '../../../src/sim/slides';
import { cellAt, centreX, centreZ } from '../../../src/sim/space';
import { isOverBasket, layBaskets } from '../../../src/sim/tricks/baskets';
import { EFFECTS, SHELL, TRICK_LIMITS } from '../../../src/sim/tricks/tables';
import { EFFECT_IDS, ITEM_IDS, type ItemId } from '../../../src/sim/tricks/types';
import { grant, noEffects } from '../../../src/sim/tricks/effects';
import { mostSpeedBehindVictim } from '../../../src/sim/tricks/slaps';
import { zigzag } from '../../../src/sim/tricks/sway';
import { canDropPeel } from '../../../src/sim/tricks/peels';
import { MAZE, PLAYER } from '../../../src/sim/tuning';
import { DIFFICULTIES, type Level, type MatchState, type PlayerInput, type SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL, WESTWARDS } from '../../support/arena';
import { arenaWithSlide } from '../../support/slideArena';
import { ALL_TRICKS } from '../../support/trickArena';

const USING: PlayerInput = { ...STILL, item: true };
const ACTING: PlayerInput = { ...STILL, act: true };
const LEVELS = 40;

interface RideArena {
  level: Level;
  state: MatchState;
  mouth: number;
  foot: number;
  run: (inputs: readonly PlayerInput[], ticks: number) => SimEvent[];
  put: (index: number, cell: number, aside?: number) => void;
}

function rideArena(kind: SlideKind = 'park', players = 2): RideArena {
  const { level, mouth, foot } = arenaWithSlide(kind);
  const state = createMatch(level, { players, gulls: 'none', rules: ALL_TRICKS });
  state.tick = TRICK_LIMITS.calmTicks;
  state.tricks!.baskets = [];
  const put = (index: number, cell: number, aside = 0): void => {
    Object.assign(state.players[index], { x: centreX(level.size, cell) + aside, z: centreZ(level.size, cell), facingX: 1, facingZ: 0 });
  };
  state.players.forEach((_, index) => put(index, mouth));
  const run = (inputs: readonly PlayerInput[], ticks: number): SimEvent[] =>
    Array.from({ length: ticks }).flatMap(() => {
      stepMatch(level, state, inputs);
      return state.events;
    });
  return { level, state, mouth, foot, run, put };
}

describe('on a slide', () => {
  it.each(ITEM_IDS)('nobody uses the %s in the hand, and it is still there at the foot', (item) => {
    const { state, run } = rideArena();
    const [player] = state.players;
    Object.assign(player, { item, slide: seatOn(0) });
    const events: SimEvent[] = [];
    while (player.slide) events.push(...run([USING], 1), ...run([STILL], 1));
    expect(events.filter(({ type }) => type === 'itemUsed' || type === 'itemWaits')).toEqual([]);
    expect(player.item).toBe(item);
  });

  it('nobody throws the chestnut nor slaps whoever is beside', () => {
    const { state, mouth, run, put } = rideArena();
    const [rider, other] = state.players;
    put(1, mouth, 0.4);
    Object.assign(rider, { slide: seatOn(0), armed: true, carries: 'chestnut' });
    const events = [...run([ACTING], 1), ...run([STILL], 1), ...run([ACTING], 1)];
    expect(events.filter(({ type }) => ['thrown', 'trickWarns', 'gesture'].includes(type))).toEqual([]);
    expect([rider.armed, other.effects.slapped]).toEqual([true, 0]);
  });

  it.each(['slap', 'tinta', 'orballo', 'polbo', 'chestnut'] as const)('the %s that was already coming fails when its victim gets on', (trick) => {
    const { state, mouth, run, put } = rideArena();
    const { slaps, threats } = state.tricks!;
    const [by, victim] = [1, 0];
    put(by, mouth, -0.6);
    const { x, z } = state.players[victim];
    if (trick === 'slap') slaps.push({ by, victim, ticksLeft: 5 });
    else threats.push({ trick, by, victim, x, z, ticksLeft: 5, isDodged: false });
    state.players[victim].slide = seatOn(0);
    const events = run([STILL, STILL], 10);
    expect(events.filter(({ type }) => type === 'trick')).toEqual([]);
    expect(state.players[victim].effects).toEqual(noEffects());
    expect([state.tricks!.slaps, state.tricks!.threats]).toEqual([[], []]);
  });

  it('whoever had the hand up or a shell spinning loses it by getting on', () => {
    const { state, run } = rideArena();
    const [rider] = state.players;
    rider.item = 'vieira';
    run([USING], 1);
    expect(state.tricks!.bodies.length).toBe(1);
    state.tricks!.slaps.push({ by: 0, victim: 1, ticksLeft: 20 });
    rider.slide = seatOn(0);
    run([STILL], 1);
    expect([state.tricks!.bodies, state.tricks!.slaps]).toEqual([[], []]);
  });

  it('what they had on goes on, and the cloud comes along without passing to anybody', () => {
    const { state, mouth, run, put } = rideArena();
    const [rider] = state.players;
    put(1, mouth, 0.7);
    put(0, mouth, 1.2);
    Object.assign(rider, { slide: seatOn(0) });
    rider.effects.drizzled = 200;
    rider.effects.umbrella = 200;
    state.tricks!.cloud = { by: 1, holder: 0, from: null, staysUntil: 0, ticksLeft: 200 };
    run([STILL], 20);
    expect(state.tricks!.cloud?.holder).toBe(0);
    expect([rider.effects.drizzled, rider.effects.umbrella]).toEqual([180, 180]);
    expect(state.tricks!.puddles).toEqual([]);
  });

  it('nobody gets on while they cannot move by themselves', () => {
    const { level, state, mouth, run, put } = rideArena();
    const [player] = state.players;
    put(0, mouth, MAZE.cell / 2 - 0.1);
    player.vx = PLAYER.speed;
    grant(player, 'slipping');
    run([EASTWARDS], 10);
    expect([player.slide, cellAt(level.size, player.x, player.z)]).toEqual([null, mouth]);
    player.effects = noEffects();
    run([EASTWARDS], 10);
    expect(player.slide).not.toBeNull();
  });
});

it('the water washes off the ink and the stain, and in the park they go on', () => {
  for (const kind of ['water', 'park'] as const) {
    const { state, mouth, run, put } = rideArena(kind);
    const [player] = state.players;
    put(0, mouth, MAZE.cell / 2 - 0.1);
    player.vx = PLAYER.speed;
    grant(player, 'inked');
    player.stainTicks = 100;
    const events = run([EASTWARDS], 3);
    const isWashed = kind === 'water';
    expect([player.slide !== null, player.effects.inked === 0, player.stainTicks === 0]).toEqual([true, isWashed, isWashed]);
    expect(events.some((event) => event.type === 'effectEnds' && event.effect === 'inked')).toBe(isWashed);
  }
});

describe('beside a slide', () => {
  it('a shell bounces at the mouth and at the foot, and never goes under', () => {
    const { level, state, mouth, foot, run, put } = rideArena();
    const inside = level.slides[0].path.slice(1, -1);
    for (const [cell, facingX] of [[mouth - 1, 1], [foot + 1, -1]] as const) {
      put(0, cell);
      put(1, level.exits[0].cell);
      Object.assign(state.players[0], { item: 'vieira', facingX });
      run([USING], 1);
      const [shell] = state.tricks!.bodies;
      for (let tick = 0; tick < SHELL.ticks + SHELL.spinTicks; tick++) {
        run([STILL], 1);
        expect(inside).not.toContain(cellAt(level.size, shell.x, shell.z));
      }
      expect(shell.bouncesLeft).toBeLessThan(SHELL.bounces);
    }
  });

  it('no peel is dropped at the mouth, at the foot nor from the next cell onto them', () => {
    const { level, state, mouth, foot, put } = rideArena();
    const canDropAt = (cell: number, aside: number, facingX: number): boolean => {
      put(0, cell, aside);
      state.players[0].facingX = facingX;
      return canDropPeel(level, state, 0);
    };
    const HALF = MAZE.cell / 2;
    expect([canDropAt(mouth, 0, 1), canDropAt(foot, 0, 1)]).toEqual([false, false]);
    expect([canDropAt(mouth - 1, HALF - 0.1, -1), canDropAt(foot + 1, 0.1 - HALF, 1)]).toEqual([false, false]);
    expect(canDropAt(mouth - 1, 0, 1)).toBe(true);
  });

  it('the cloud leaves no puddle at the mouth', () => {
    const { state, run } = rideArena();
    state.players[0].effects.drizzled = 100;
    state.tricks!.cloud = { by: 1, holder: 0, from: null, staysUntil: Infinity, ticksLeft: 100 };
    run([STILL, STILL], 5);
    expect(state.tricks!.puddles).toEqual([]);
  });

  it('the sway of the herbs does not push anybody under it', () => {
    const { level, state, mouth, put } = rideArena();
    const [player] = state.players;
    put(0, mouth, MAZE.cell / 2 - 0.02);
    Object.assign(player, { facingX: 0, facingZ: 1 });
    for (let ticks = 1; ticks <= EFFECTS.herbs.ticks; ticks++) {
      player.effects.herbs = ticks;
      zigzag(level, player);
      expect(cellAt(level.size, player.x, player.z)).not.toBe(level.slides[0].path[1]);
    }
    expect((level.passages[mouth] >> EAST) & 1).toBe(1);
    expect((level.passages[mouth] >> SOUTH) & 1).toBe(0);
  });
});

describe('the baskets of Redes', () => {
  const levels = DIFFICULTIES.flatMap((difficulty) => Array.from({ length: LEVELS }, (_, index) => generateLevel(difficulty, index + 1, index % 3, 'redes')));

  it('leave the mouths, the feet and the ground under the slides free, except one on a lane of each', () => {
    for (const level of levels) {
      const baskets = layBaskets(level, { seed: 7 });
      const cells = new Set(level.slides.flatMap(({ path }) => path));
      expect(baskets.filter(({ cell, ride }) => !ride && cells.has(cell))).toEqual([]);
      expect(baskets.flatMap(({ ride }) => (ride ? [ride.slide] : []))).toEqual(level.slides.map((_, index) => index));
    }
  });

  it('on a lane have nothing in front, and leave another lane free beside them', () => {
    for (const level of levels) {
      for (const { cell, ride } of layBaskets(level, { seed: 7 })) {
        if (!ride) continue;
        const slide = level.slides[ride.slide];
        const free = freeLanesAt(slide, ride.along);
        expect(free).toContain(ride.lane);
        expect(free.length).toBeGreaterThan(1);
        expect(slide.path.slice(1, -1)).toContain(cell);
        const { x, z } = placeOnSlide(level, slide, ride.along, ride.lane);
        expect(cellAt(level.size, x, z)).toBe(cell);
      }
    }
  });
});

describe('the basket on a lane', () => {
  const withBasket = (lane: number, item: ItemId | null = null): RideArena & { ride: (input: PlayerInput) => SimEvent[] } => {
    const arena = rideArena();
    const { level, state, run } = arena;
    state.tricks!.baskets = [{ cell: level.slides[0].path[2], ride: { slide: 0, along: 2.4, lane }, openedBy: [] }];
    const [player] = state.players;
    Object.assign(player, { item, slide: seatOn(0) });
    const ride = (input: PlayerInput): SimEvent[] => {
      const events: SimEvent[] = [];
      while (player.slide) events.push(...run([input], 1));
      return events;
    };
    return { ...arena, ride };
  };
  const found = (events: readonly SimEvent[]): number => events.filter(({ type }) => type === 'basket').length;

  it('gives its item to whoever goes down that lane, and to nobody on another', () => {
    expect([0, 1, -1].map((lane) => found(withBasket(lane).ride(STILL)))).toEqual([1, 0, 0]);
  });

  it('stays there for whoever has the hand full, and for whoever walks beside the slide', () => {
    const { level, state, ride } = withBasket(0, 'allo');
    expect(found(ride(STILL))).toBe(0);
    const [basket] = state.tricks!.baskets;
    expect(basket.openedBy).toEqual([]);
    const { x, z } = placeOnSlide(level, level.slides[0], 2.4, 0);
    expect(isOverBasket(level, { x, z, slide: null }, basket)).toBe(false);
  });

  it('is what the rivals go for with the hand empty', () => {
    const caught = Array.from({ length: 30 }, (_, seed) => {
      const { level, state } = withBasket(seed % 2 ? 1 : -1);
      const mind = createMind(level, 'hard', seed * 7919 + 1);
      while (state.players[0].slide) stepMatch(level, state, [decide(mind, observe(level, state, 0))]);
      return state.tricks!.baskets[0].openedBy.includes(0);
    });
    expect(caught.filter(Boolean).length).toBeGreaterThan(20);
  });
});

describe('the pace', () => {
  it('never goes above one and a half, whatever they have on', () => {
    const { level, state } = rideArena();
    const [player] = state.players;
    const hurries = EFFECT_IDS.filter((id) => EFFECTS[id].pace > 1);
    expect(hurries.sort()).toEqual(['herbs', 'pepper', 'rush']);
    for (let some = 0; some < 2 ** hurries.length; some++) {
      player.effects = noEffects();
      hurries.forEach((id, index) => (player.effects[id] = (some >> index) & 1 ? 50 : 0));
      for (const hasteTicks of [0, 50]) {
        player.hasteTicks = hasteTicks;
        expect(paceOf(level, player)).toBeLessThanOrEqual(1.5);
        expect(paceOf(level, player)).toBe(Math.max(hasteTicks > 0 ? paceOf(level, { ...player, effects: noEffects() }) : 1, ...hurries.filter((id) => player.effects[id] > 0).map((id) => EFFECTS[id].pace)));
      }
    }
  });

  it('is held back only for whoever is about to slap somebody who can be slapped', () => {
    const { level, state, mouth, put } = rideArena();
    const [slapper, victim] = state.players;
    put(0, mouth, -1.4);
    put(1, mouth, -0.4);
    grant(slapper, 'rush');
    victim.vx = PLAYER.speed;
    expect(mostSpeedBehindVictim(level, state, 0)).toBe(Infinity);
    state.tricks!.slaps.push({ by: 0, victim: 1, ticksLeft: 20 });
    expect(mostSpeedBehindVictim(level, state, 0)).toBeCloseTo(PLAYER.speed);
    victim.shieldTicks = 30;
    expect(mostSpeedBehindVictim(level, state, 0)).toBe(Infinity);
    Object.assign(victim, { shieldTicks: 0, slide: seatOn(0) });
    expect(mostSpeedBehindVictim(level, state, 0)).toBe(Infinity);
  });
});

it('a rival neither rolls a shell down a slide nor spends the herbs before one', () => {
  for (const item of ['vieira', 'herbas'] as const) {
    const { level, state, foot, put } = rideArena('park', 2);
    const [player] = state.players;
    put(1, foot, 1);
    Object.assign(player, { item });
    const mind = createMind(level, 'hard', 1);
    mind.sureOfTheWay = true;
    mind.passages = [...level.passages];
    const inputs = [];
    for (let tick = 0; tick < 120 && !player.slide; tick++) {
      inputs.push(decide(mind, observe(level, state, 0)));
      stepMatch(level, state, [tick < 100 ? STILL : inputs[tick], WESTWARDS]);
    }
    expect(inputs.some((input) => input.item)).toBe(false);
  }
});
