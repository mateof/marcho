import { describe, expect, it } from 'vitest';
import { clipsOf } from '../../src/characters/cast';
import { announced, isAlwaysOn, poseOfHazard, stageTicks } from '../../src/render/hazards/clock';
import { threatOf } from '../../src/render/hazards/DangerMats';
import { swingSpot, throwOf } from '../../src/render/hazards/models';
import { fittedTime, withSteadyLights } from '../../src/render/hazards/StagedClip';
import { KIND_LOOKS, lookOfHazard } from '../../src/render/roles';
import { HAZARD_VARIANTS, hazardPose, type HazardVariantId } from '../../src/sim/hazards';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAZE, TICK_RATE } from '../../src/sim/tuning';
import type { Hazard } from '../../src/sim/types';

const VARIANTS = Object.keys(HAZARD_VARIANTS) as HazardVariantId[];
const SECONDS = 20;
const hazardOf = (variant: HazardVariantId, extras: object = {}): Hazard => ({ cell: 0, axis: 'x', variant, offset: 0, ...extras }) as Hazard;
const poseAt = (hazard: Hazard, tick: number) => announced(hazardPose(hazard, tick), HAZARD_VARIANTS[hazard.variant]);

function mostFlashesInOneSecond(values: readonly number[]): number {
  const turns: number[] = [];
  let [low, high] = [values[0], values[0]];
  let goesUp: boolean | null = null;
  values.forEach((value, tick) => {
    low = Math.min(low, value);
    high = Math.max(high, value);
    if (goesUp !== true && value - low >= 0.1) {
      turns.push(tick);
      goesUp = true;
      high = value;
    } else if (goesUp !== false && high - value >= 0.1) {
      turns.push(tick);
      goesUp = false;
      low = value;
    }
  });
  return Math.max(0, ...turns.map((from) => Math.floor(turns.filter((tick) => tick >= from && tick < from + TICK_RATE).length / 2)));
}

it('counts flashes the way the rule does', () => {
  const blinking = Array.from({ length: 180 }, (_, tick) => Math.floor(tick / 6) % 2);
  expect(mostFlashesInOneSecond(blinking)).toBeGreaterThanOrEqual(4);
  expect(mostFlashesInOneSecond(Array.from({ length: 180 }, () => 1))).toBe(0);
});

describe.each(VARIANTS)('%s', (variant) => {
  const hazard = hazardOf(variant);
  const ticks = Array.from({ length: SECONDS * TICK_RATE }, (_, tick) => tick);
  const look = lookOfHazard(hazard)!;

  it('flashes fewer than three times in any second', () => {
    const marks = ticks.map((tick) => threatOf(poseAt(hazard, tick), HAZARD_VARIANTS[variant].activeTicks));
    expect(mostFlashesInOneSecond(marks.map(([grown]) => grown))).toBeLessThan(3);
    expect(mostFlashesInOneSecond(marks.map(([, solid]) => solid))).toBeLessThan(3);
    const clips = clipsOf(look.role);
    for (const light of ['dots', 'low', 'high', 'flame', 'hot']) {
      const shown = ticks.map((tick) => {
        const { stage, progress } = poseAt(hazard, tick);
        const clip = clips[stage === 'active' ? (look.activeHigh && !HAZARD_VARIANTS[variant].jumpable ? look.activeHigh : look.active) : look[stage]];
        const seconds = stage === 'idle' ? (tick / TICK_RATE) % clip.seconds : fittedTime(clip, progress, stageTicks(hazard, stage) / TICK_RATE);
        return withSteadyLights(clip.at(seconds)).faces[light] ?? 0;
      });
      expect(mostFlashesInOneSecond(shown), light).toBeLessThan(3);
    }
  });

  it.skipIf(isAlwaysOn(HAZARD_VARIANTS[variant]))('warns on the ground before it hurts, with a shape and not only a colour', () => {
    const stageAt = (tick: number): string => poseAt(hazard, tick).stage;
    let start = HAZARD_VARIANTS[variant].period;
    while (stageAt(start) !== 'active' || stageAt(start - 1) === 'active') start += 1;
    let warned = start - 1;
    while (stageAt(warned - 1) === 'warning') warned -= 1;
    const [early] = threatOf(poseAt(hazard, warned), HAZARD_VARIANTS[variant].activeTicks);
    const [late] = threatOf(poseAt(hazard, start - 2), HAZARD_VARIANTS[variant].activeTicks);
    expect(start - warned).toBeGreaterThanOrEqual(20);
    expect(late).toBeGreaterThan(0.8);
    expect(early).toBeLessThan(late);
  });

  it('has a model of its own when the simulation does not name one', () => {
    expect(look).not.toBeNull();
    expect(Object.values(KIND_LOOKS)).toContain(look);
  });
});

it('uses the model of the kind before the one of the mechanic', () => {
  const [variant] = VARIANTS;
  expect(lookOfHazard(hazardOf(variant, { kind: 'balbina' }))).toBe(KIND_LOOKS.balbina);
  expect(lookOfHazard(hazardOf(variant, { kind: 'gaivota' }))).toBe(lookOfHazard(hazardOf(variant)));
});

it.each(Object.entries(KIND_LOOKS))('%s only asks for clips that its model has', (_kind, { role, idle, warning, active, activeHigh }) => {
  const names = Object.keys(clipsOf(role));
  for (const name of [idle, warning, active, activeHigh ?? active]) expect(names).toContain(name);
});

it('walks Moncho along the arm that the simulation swings', () => {
  for (let turn = 0.05; turn < 0.5; turn += 0.05) {
    const { along, across } = swingSpot({ stage: 'active', progress: turn * 2, ticksLeft: 1, turn });
    const fromPivot = across + MAZE.corridor / 2;
    const angle = turn * Math.PI * 2;
    expect(Math.abs(fromPivot * Math.cos(angle) - along * Math.sin(angle))).toBeLessThan(0.36);
  }
  const end = swingSpot({ stage: 'active', progress: 1, ticksLeft: 0, turn: 0.5 });
  const rest = swingSpot({ stage: 'idle', progress: 0, ticksLeft: 80, turn: 0.5 });
  expect(rest.along).toBeCloseTo(end.along);
  expect(rest.across).toBeCloseTo(end.across);
});

it('points the ground marks of Balbina to where she is about to throw', () => {
  const { balbina, percebes, polbo } = KIND_LOOKS;
  expect(throwOf(balbina, { stage: 'active', turn: 0.2 })).toBe(1);
  expect(throwOf(balbina, { stage: 'warning', turn: 0.48 })).toBe(-1);
  expect(throwOf(balbina, { stage: 'active', turn: 0.7 })).toBe(-1);
  expect(throwOf(balbina, { stage: 'warning', turn: 0.98 })).toBe(1);
  expect(throwOf(percebes, { stage: 'active', turn: 0.1 })).toBe(1);
  expect(throwOf(polbo, { stage: 'active', turn: 0.1 })).toBe(0);
});

it('shows a hazard at rest for as long as a truce keeps it calm', () => {
  const level = generateLevel('normal', 5);
  const state = createMatch(level, { players: 1 });
  state.tick = 0;
  while (poseOfHazard(level, state, 0).stage !== 'active') state.tick += 1;
  Object.assign(state, { hazardClocks: [{ delay: 0, calmUntil: state.tick + 1 }] });
  expect(poseOfHazard(level, state, 0).stage).toBe('idle');
  Object.assign(state, { hazardClocks: [{ delay: 0, calmUntil: state.tick }] });
  expect(poseOfHazard(level, state, 0).stage).toBe('active');
});
