import { describe, expect, it } from 'vitest';
import { decide } from '../../src/sim/ai/driver';
import { createMind } from '../../src/sim/ai/mind';
import { observe } from '../../src/sim/ai/view';
import { stepBite } from '../../src/sim/dogs';
import { createMatch, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { EAST, isLevel } from '../../src/sim/maze/grid';
import { distancesFrom } from '../../src/sim/maze/distances';
import { cheapestRoutes } from '../../src/sim/maze/routeCost';
import { CELLS_TO_A_MOUTH, CHEAPEST_BY_SLIDE, costsWithSlides, openSlides, walledIn } from '../../src/sim/maze/placeSlides';
import { isExposed } from '../../src/sim/setbacks';
import { type Bump, freeLanesAt, SLIDE, SLIDES, type SlideKind } from '../../src/sim/slides';
import { cellAt, centreX } from '../../src/sim/space';
import { grant } from '../../src/sim/tricks/effects';
import { INPUT_RANGE, MAZE, PLAYER } from '../../src/sim/tuning';
import { DIFFICULTIES, type Level, type PlayerInput, type SimEvent } from '../../src/sim/types';
import { roundOf } from '../../tools/balance/rounds';
import { problemsOf } from '../../tools/balance/levels';
import { arenaWith, EASTWARDS, STILL, WESTWARDS } from '../support/arena';
import { arenaWithSlide } from '../support/slideArena';

const KINDS: readonly SlideKind[] = ['park', 'water'];
const LEVELS = 40;
const SOUTHWARDS: PlayerInput = { ...STILL, z: INPUT_RANGE };
const NORTHWARDS: PlayerInput = { ...STILL, z: -INPUT_RANGE };

function atTheMouth(kind: SlideKind, bumps: Bump[] = []): ReturnType<typeof arenaWithSlide> & { ride: (input: PlayerInput) => { ticks: number; events: SimEvent[] } } {
  const arena = arenaWithSlide(kind, bumps);
  const { level, player, run } = arena;
  player.x = centreX(level.size, arena.mouth) + 1;
  while (!player.slide) run(EASTWARDS, 1);
  const ride = (input: PlayerInput): { ticks: number; events: SimEvent[] } => {
    const events: SimEvent[] = [];
    let ticks = 0;
    for (; player.slide; ticks++) events.push(...run(input, 1));
    return { ticks, events };
  };
  return { ...arena, ride };
}

function isNear(level: Level, path: readonly number[], mouth: number): boolean {
  const { steps } = distancesFrom(level, [mouth]);
  return path.some((cell) => steps[cell] >= 0 && steps[cell] <= CELLS_TO_A_MOUTH);
}

function sit(run: (input: PlayerInput, ticks: number) => SimEvent[]): void {
  run(STILL, SLIDE.seatTicks);
}

describe.each(KINDS)('a %s slide', (kind) => {
  it('takes whoever runs into its mouth down to the other street, along every cell between them', () => {
    const { level, player, foot, mouth, last, ride } = atTheMouth(kind);
    expect(player.slide!.seatTicks).toBe(SLIDE.seatTicks);
    const { ticks, events } = ride(STILL);
    expect(cellAt(level.size, player.x, player.z)).toBe(foot);
    expect(player.thread.slice(-last - 1)).toEqual(Array.from({ length: last + 1 }, (_, step) => mouth + step));
    expect(events.at(-1)).toMatchObject({ type: 'slideEnds', isClean: true });
    const running = ((last - 0.8) * MAZE.cell) / PLAYER.speed;
    expect(ticks).toBeLessThan(running);
    expect(player.vx).toBeCloseTo(PLAYER.speed);
  });

  it('goes at its own pace', () => {
    const { player, run } = atTheMouth(kind);
    sit(run);
    run(STILL, 40);
    expect(player.vx).toBeCloseTo(PLAYER.speed * (kind === 'park' ? 1.4 : 1.6));
  });

  it('cannot be climbed from the foot', () => {
    const { level, player, run, foot } = arenaWithSlide(kind);
    player.x = centreX(level.size, foot);
    run(WESTWARDS, 60);
    expect(cellAt(level.size, player.x, player.z)).toBe(foot);
    expect(player.slide).toBeNull();
  });

  it('goes faster crouching, but changes lane half as fast', () => {
    const plain = atTheMouth(kind).ride(STILL).ticks;
    expect(atTheMouth(kind).ride(EASTWARDS).ticks).toBeLessThan(plain - 3);
    const { player, run } = atTheMouth(kind);
    sit(run);
    run(SOUTHWARDS, 6);
    expect(player.slide!.isTucked).toBe(false);
    run(EASTWARDS, 1);
    expect(player.slide!.isTucked).toBe(true);
  });

  it('changes lane towards the side of the screen that is pushed', () => {
    for (const [input, lane] of [[SOUTHWARDS, 1], [NORTHWARDS, -1]] as const) {
      const { player, run } = atTheMouth(kind);
      sit(run);
      run(input, kind === 'park' ? 9 : 15);
      run(STILL, 20);
      expect(player.slide!.lane).toBeCloseTo(lane, 1);
      expect(Math.sign(player.z)).toBe(lane);
    }
  });

  it('loses 40 % of its pace for half a second against whatever lies on the lane, and never stops', () => {
    const bumps = [{ along: 2.4, lane: 0 }];
    const clean = atTheMouth(kind).ride(STILL).ticks;
    const { player, run, state } = atTheMouth(kind, bumps);
    let least = Infinity;
    let hits = 0;
    let ticks = 0;
    while (player.slide) {
      const [x] = [player.x];
      const sat = player.slide.seatTicks > 0;
      hits += run(STILL, 1).filter(({ type }) => type === 'slideBumps').length;
      if (!sat && player.slide) least = Math.min(least, player.x - x);
      ticks += 1;
    }
    expect(hits).toBe(1);
    expect(least).toBeGreaterThan(PLAYER.speed * 0.5);
    expect(ticks).toBeGreaterThan(clean + 5);
    expect(state.events.at(-1)).toMatchObject({ type: 'slideEnds', isClean: false });
    expect(player.effects.rush).toBe(0);
  });

  it('jumps over what lies on the lane', () => {
    const { player, run, state } = atTheMouth(kind, [{ along: 2.4, lane: 0 }]);
    sit(run);
    while (player.slide!.along < 2.05) run(STILL, 1);
    run({ ...STILL, jump: true }, 1);
    while (player.slide) run(STILL, 1);
    expect(state.events.at(-1)).toMatchObject({ type: 'slideEnds', isClean: true });
  });

  it('scrapes the edge if the push goes on, and loses 30 % of the pace', () => {
    const { player, run } = atTheMouth(kind);
    sit(run);
    const events = run(SOUTHWARDS, 45);
    expect(events.filter(({ type }) => type === 'slideBumps').length).toBeGreaterThan(0);
    expect(player.slide === null || Math.abs(player.slide.lane) <= SLIDE.rim).toBe(true);
  });

  it('gives half a second of protection at the foot, and half a sprint after a clean run', () => {
    const { player, ride } = atTheMouth(kind);
    ride(STILL);
    expect(player.shieldTicks).toBe(30);
    expect(player.effects.rush).toBe(44);
  });

  it('keeps everybody else away while it lasts', () => {
    const { player, run } = atTheMouth(kind);
    expect(isExposed(player)).toBe(false);
    player.item = 'allo';
    const events = run({ ...STILL, act: true, item: true }, 10);
    expect(events.map(({ type }) => type)).toEqual([]);
    expect(player.item).toBe('allo');
  });

  it('does not take whoever is pushed into it while stunned', () => {
    const { level, player, run, mouth } = arenaWithSlide(kind);
    Object.assign(player, { x: centreX(level.size, mouth) + 1.4, mode: 'stunned', modeTicks: 40, vx: 0.13 });
    run(STILL, 30);
    expect(cellAt(level.size, player.x, player.z)).toBe(mouth);
    expect(player.slide).toBeNull();
  });

  it('is ridden by the rivals, who dodge what lies on it', () => {
    const outcomes = Array.from({ length: 30 }, (_, seed) => {
      const { level, state } = arenaWithSlide(kind, [{ along: 1.9, lane: 0 }, { along: 3.2, lane: -1 }]);
      const mind = createMind(level, 'hard', seed * 7919 + 1);
      mind.sureOfTheWay = true;
      mind.passages = [...level.passages];
      const events: SimEvent[] = [];
      while (!state.over && state.tick < 1500) {
        stepMatch(level, state, [decide(mind, observe(level, state, 0))]);
        events.push(...state.events);
      }
      expect(events.some(({ type }) => type === 'finish')).toBe(true);
      return events.find((event) => event.type === 'slideEnds');
    });
    expect(outcomes.filter((event) => event?.type === 'slideEnds' && event.isClean).length).toBeGreaterThan(22);
  });
});

it('answers at once in the park and with inertia in the water', () => {
  const laneAfter = (kind: SlideKind): number => {
    const { player, run } = atTheMouth(kind);
    sit(run);
    run(SOUTHWARDS, 8);
    return player.slide!.lane;
  };
  expect(laneAfter('park')).toBeCloseTo(8 / 9);
  expect(laneAfter('water')).toBeLessThan(0.3);
});

it('has a brake in the park and none in the water', () => {
  const plain = KINDS.map((kind) => atTheMouth(kind).ride(STILL).ticks);
  const braked = KINDS.map((kind) => atTheMouth(kind).ride(WESTWARDS).ticks);
  expect(braked[0]).toBeGreaterThan(plain[0] * 1.2);
  expect(braked[1]).toBe(plain[1]);
});

it('only the water washes the ink and the stain off', () => {
  for (const kind of KINDS) {
    const { level, player, run, mouth } = arenaWithSlide(kind);
    player.x = centreX(level.size, mouth) + 1.2;
    grant(player, 'inked');
    player.stainTicks = 100;
    while (!player.slide) run(EASTWARDS, 1);
    expect([player.effects.inked === 0, player.stainTicks === 0]).toEqual([SLIDES[kind].cleans, SLIDES[kind].cleans]);
  }
});

it('shakes off the dog that was holding on', () => {
  const { level, state, player, mouth, run } = arenaWithSlide('park');
  player.x = centreX(level.size, mouth) + 1.4;
  while (!player.slide) run(EASTWARDS, 1);
  player.bittenTicks = 120;
  Object.assign(state.chaser, { mode: 'biting', target: 0 });
  stepBite(level, state);
  expect(player.bittenTicks).toBe(0);
  expect(state.chaser.mode).toBe('returning');
});

describe.each(DIFFICULTIES)('the slides of Redes on %s', (difficulty) => {
  const levels = Array.from({ length: LEVELS }, (_, index) => generateLevel(difficulty, index + 1, roundOf(index + 1), 'redes'));

  it('cross blocks from street to street, in one direction and without being needed or shutting anybody in', () => {
    expect(levels.flatMap((level) => problemsOf(level).map((problem) => `seed ${level.seed}: ${problem}`))).toEqual([]);
    expect(new Set(levels.map(({ slides }) => slides.length))).toEqual(new Set([{ easy: 2, normal: 2, hard: 3 }[difficulty]]));
  });

  it('stand with both ends on level ground, and never climb', () => {
    for (const { heights, slides, open, size } of levels) {
      for (const { path } of slides) {
        const [mouth, foot] = [path[0], path[path.length - 1]];
        for (const end of [mouth, foot]) expect(isLevel({ size, open }, heights, end)).toBe(true);
        expect(heights[mouth]).toBeGreaterThanOrEqual(heights[foot]);
      }
    }
  });

  it('are of both kinds', () => {
    expect(new Set(levels.flatMap(({ slides }) => slides.map(({ kind }) => kind)))).toEqual(new Set(KINDS));
  });

  it('lie beside the routes, and not always beside the same one', () => {
    const met = levels.map((level) => level.exits.map(({ kind, path }) => ({ kind, isMet: level.slides.some((slide) => isNear(level, path, slide.path[0])) })));
    const share = met.flat().filter(({ isMet }) => isMet).length / met.flat().length;
    expect(share).toBeGreaterThan({ easy: 0.45, normal: 0.5, hard: 0.7 }[difficulty]);
    for (const kind of ['short', 'middle', 'long']) expect(met.flat().some((route) => route.kind === kind && route.isMet), kind).toBe(true);
  });

  it('always leave a lane free, no further than one lane from the one before', () => {
    for (const slide of levels.flatMap(({ slides }) => slides)) {
      let before = [-1, 0, 1];
      for (const row of [...new Set(slide.bumps.map(({ along }) => along))]) {
        const free = freeLanesAt(slide, row);
        expect(free.some((lane) => before.some((other) => Math.abs(other - lane) <= 1))).toBe(true);
        before = free;
      }
    }
  });
});

it('Porto has none', () => {
  for (const difficulty of DIFFICULTIES) expect(generateLevel(difficulty, 1).slides).toEqual([]);
});

it('a slide that would make a route more than three per cent cheaper is noticed by its cost', () => {
  const { level } = arenaWith(null);
  const { path } = level.exits[0];
  const maze = { grid: level, difficulty: 'normal' as const, hazards: [], surroundings: [], chaser: 'xabaril' as const, zone: [], zoneSteps: 1 };
  const slide = { kind: 'water' as const, path: path.slice(4, 9), bumps: [] };
  const [usual] = costsWithSlides(maze, [], [path[path.length - 1]]);
  expect(usual).toBe(cheapestRoutes(maze, 'easy').cost[path[path.length - 1]]);
  const [ridden] = costsWithSlides({ ...maze, grid: openSlides(level, [slide]) }, [slide], [path[path.length - 1]]);
  expect(ridden).toBeLessThan(usual * CHEAPEST_BY_SLIDE);
  expect(level.passages[path[4]] & (1 << EAST)).not.toBe(0);
});

it('walls in the cells under a slide from every side', () => {
  const { level } = arenaWith(null);
  const [before, cell, after] = level.exits[0].path.slice(4, 7);
  const built = walledIn(level, [cell]);
  expect(built.open[cell]).toBe(0);
  expect((built.open[before] >> EAST) & 1).toBe(0);
  expect(built.open[after]).toBe(level.open[after] & ~(1 << 2));
  expect(level.open[cell]).not.toBe(0);
});

it('about half of the rivals fancy each slide', () => {
  const level = generateLevel('normal', 5, 0, 'redes');
  const [{ path }] = level.slides;
  const fond = Array.from({ length: 200 }, (_, seed) => createMind(level, 'normal', seed)).filter(({ fancied }) => fancied.includes(path[1]));
  expect(fond.length).toBeGreaterThan(70);
  expect(fond.length).toBeLessThan(130);
});

it('the race is the same with the same inputs', () => {
  const level = generateLevel('hard', 4, 0, 'redes');
  const ends = [0, 1].map(() => {
    const state = createMatch(level, { players: 1 });
    state.tick = 0;
    const [mouth] = level.slides[0].path;
    Object.assign(state.players[0], { x: centreX(level.size, mouth) });
    for (let tick = 0; tick < 200; tick++) stepMatch(level, state, [{ ...STILL, x: tick % 90, z: 127 - (tick % 50) }]);
    return JSON.stringify(state.players[0]);
  });
  expect(ends[0]).toBe(ends[1]);
});
