import { describe, expect, it } from 'vitest';
import { decide } from '../../src/sim/ai/driver';
import { createMind } from '../../src/sim/ai/mind';
import { observe } from '../../src/sim/ai/view';
import { fingerprint } from '../../src/sim/fingerprint';
import { HAZARD_VARIANTS, VARIANT_IDS } from '../../src/sim/hazards';
import { stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { paceOf } from '../../src/sim/neighbours';
import { centreX } from '../../src/sim/space';
import { grant } from '../../src/sim/tricks/effects';
import { EFFECTS } from '../../src/sim/tricks/tables';
import { BOOST, MAZE, PLAYER } from '../../src/sim/tuning';
import { TURBOS } from '../../src/sim/turbos';
import { DIFFICULTIES, type Difficulty, type SimEvent } from '../../src/sim/types';
import { roundOf } from '../../tools/balance/rounds';
import { problemsOf } from '../../tools/balance/levels';
import { type Arena, arenaWith, EASTWARDS, startAt, STILL } from '../support/arena';

const STEP = 4;
const LEVELS = 40;
const OTHER_SIDE = -0.9;
const PHASE_STEP = 9;

function streetWithTurbo(): Arena & { potX: number } {
  const arena = arenaWith(null);
  const cell = arena.level.exits[0].path[STEP];
  const potX = centreX(arena.level.size, cell);
  arena.level.turbos.push({ cell, x: potX, z: TURBOS.aside });
  return { ...arena, potX };
}

function turbosIn(events: readonly SimEvent[]): number {
  return events.filter(({ type }) => type === 'turbo').length;
}

describe('a coffee pot beside the street', () => {
  it('gives whoever runs past down the middle a sprint of a second and a half at 1.35 times the pace', () => {
    const { player, run, potX } = streetWithTurbo();
    player.x = potX - 3;
    let ticks = 0;
    while (player.effects.rush === 0) {
      run(EASTWARDS, 1);
      ticks += 1;
    }
    expect(ticks).toBeLessThan(60);
    expect(player.effects.rush).toBe(90);
    run(EASTWARDS, 20);
    expect(player.vx).toBeCloseTo(PLAYER.speed * 1.35);
    run(EASTWARDS, 75);
    expect(player.vx).toBeCloseTo(PLAYER.speed);
  });

  it('can be left alone by keeping to the other side', () => {
    const { level, state, player, run, potX } = streetWithTurbo();
    player.x = potX - 2;
    for (let tick = 0; tick < 80; tick++) {
      player.z = OTHER_SIDE;
      run(EASTWARDS, 1);
      expect(state.events).not.toContainEqual({ type: 'turbo', player: 0, turbo: 0 });
    }
    expect(player.x).toBeGreaterThan(potX + 2);
    expect(level.turbos).toHaveLength(1);
  });

  it('serves the same person again only after twelve seconds', () => {
    const { player, run, potX } = streetWithTurbo();
    player.x = potX;
    expect(turbosIn(run(STILL, 1))).toBe(1);
    expect(turbosIn(run(STILL, 719))).toBe(0);
    expect(turbosIn(run(STILL, 1))).toBe(1);
  });

  it('makes nobody wait for the next one of the same street', () => {
    const { level, player, run, potX } = streetWithTurbo();
    const next = level.exits[0].path[STEP + 2];
    level.turbos.push({ cell: next, x: centreX(level.size, next), z: TURBOS.aside });
    player.x = potX - 2;
    const events = run(EASTWARDS, 120);
    expect(events.flatMap((event) => (event.type === 'turbo' ? [event.turbo] : []))).toEqual([0, 1]);
    expect(player.sips.map(({ turbo }) => turbo)).toEqual([0, 1]);
  });

  it('serves everybody apart, so that whoever comes first takes it from nobody', () => {
    const { level, potX } = streetWithTurbo();
    const state = startAt(level, 3);
    for (const player of state.players) Object.assign(player, { x: potX, z: 0 });
    stepMatch(level, state, [STILL, STILL, STILL]);
    expect(turbosIn(state.events)).toBe(3);
  });

  it.each([
    ['falling', { fall: { into: 'drop', ticksLeft: 40, toX: 0, toZ: 0 } }],
    ['stunned', { mode: 'stunned', modeTicks: 40 }],
    ['out', { mode: 'out' }],
  ])('serves nobody who is %s', (_, change) => {
    const { player, run, potX } = streetWithTurbo();
    Object.assign(player, { x: potX }, change);
    expect(turbosIn(run(STILL, 1))).toBe(0);
    expect(player.sips).toEqual([]);
  });

  it('never adds up with another hurry: the biggest counts, and none goes above one and a half', () => {
    const { level, player } = streetWithTurbo();
    grant(player, 'rush');
    player.hasteTicks = 90;
    expect(BOOST.hastePace).toBeLessThan(EFFECTS.rush.pace);
    expect(paceOf(level, player)).toBe(1.35);
    grant(player, 'herbs');
    expect(paceOf(level, player)).toBe(1.5);
  });

  it('leaves no trace in the fingerprint of whoever has never met one', () => {
    const { state, player } = streetWithTurbo();
    const before = fingerprint(state);
    const { sips, ...plain } = player;
    expect(sips).toEqual([]);
    expect(fingerprint({ ...state, players: [plain as typeof player] })).toBe(before);
    player.sips = [{ turbo: 0, readyAt: 5 }];
    expect(fingerprint(state)).not.toBe(before);
  });
});

describe.each(DIFFICULTIES)('the turbos of Redes on %s', (difficulty) => {
  it('are two on each route, beside a straight, level street and three cells or more from every danger', () => {
    const broken = Array.from({ length: LEVELS }, (_, index) => {
      const level = generateLevel(difficulty, index + 1, roundOf(index + 1), 'redes');
      expect(level.turbos).toHaveLength(8);
      return problemsOf(level).map((problem) => `seed ${index + 1}: ${problem}`);
    });
    expect(broken.flat()).toEqual([]);
  });
});

it('Porto has none', () => {
  for (const difficulty of DIFFICULTIES) expect(generateLevel(difficulty, 1).turbos).toEqual([]);
});

describe('a rival in a rush', () => {
  const failuresOf = (skill: Difficulty, isRushing: boolean): number => {
    let fails = 0;
    for (const variant of VARIANT_IDS.filter((id) => !HAZARD_VARIANTS[id].roams)) {
      for (let offset = 0; offset < HAZARD_VARIANTS[variant].period; offset += PHASE_STEP) {
        const { level, state } = arenaWith(variant, offset);
        const cell = level.exits[0].path[2];
        if (isRushing) level.turbos.push({ cell, x: centreX(level.size, cell), z: TURBOS.aside });
        const mind = createMind(level, skill, Math.imul(offset + 1, 7919));
        mind.sureOfTheWay = true;
        while (!state.over && state.tick < 60 * MAZE.cell * 20) {
          stepMatch(level, state, [decide(mind, observe(level, state, 0))]);
          fails += state.events.filter(({ type }) => type === 'stun' || type === 'reel' || type === 'shove').length;
        }
      }
    }
    return fails;
  };

  it.each(['normal', 'hard'] as const)('crosses what the neighbours leave in the way as well as without it: %s', (skill) => {
    expect(failuresOf(skill, true)).toBeLessThanOrEqual(failuresOf(skill, false) * 1.25);
  });
});
