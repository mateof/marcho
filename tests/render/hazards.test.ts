import { InstancedMesh, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { clipsOf } from '../../src/characters/cast';
import { Vision } from '../../src/render/core/Vision';
import { Cloakroom } from '../../src/render/hazards/Cloakroom';
import { announced, isAlwaysOn, poseOfHazard, stageTicks } from '../../src/render/hazards/clock';
import { threatOf } from '../../src/render/hazards/DangerMats';
import { HazardStage } from '../../src/render/hazards/HazardStage';
import { swingSpot, throwOf } from '../../src/render/hazards/models';
import { fittedTime, withSteadyLights } from '../../src/render/hazards/StagedClip';
import { TrinketHeap } from '../../src/render/hazards/TrinketHeap';
import { KIND_LOOKS, lookOfHazard } from '../../src/render/roles';
import { HAZARD_VARIANTS, hazardPose, hazardTick, type HazardVariantId, isHazardActive, isHazardCalm } from '../../src/sim/hazards';
import { createMatch, IDLE_INPUT, stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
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

describe.each(VARIANTS.filter((variant) => !HAZARD_VARIANTS[variant].roams && !isAlwaysOn(HAZARD_VARIANTS[variant])))('%s and a truce', (variant) => {
  const { period, warnTicks } = HAZARD_VARIANTS[variant];
  const truceAt = Array.from({ length: 12 }, (_, step) => 1000 + Math.round((step * period) / 12));

  it.each(truceAt)('only looks dangerous when it is, and warns before it hurts again, with music from %i', (from) => {
    const base = generateLevel('normal', 5);
    const hazard: Hazard = { ...base.hazards[0], variant, offset: 0, track: [] };
    const level = { ...base, hazards: [hazard], hazardsNear: base.hazardsNear.map(() => []) };
    const state = createMatch(level, { players: 1 });
    state.tick = from;
    const until = from + 200;
    state.truces.push({ helper: null, x: centreX(level.size, hazard.cell), z: centreZ(level.size, hazard.cell), radius: 5, endsAt: until });
    let warned = Infinity;
    let rested = false;
    for (let tick = 0; tick < 200 + period * 2; tick++) {
      stepMatch(level, state, [IDLE_INPUT]);
      const pose = poseOfHazard(level, state, 0);
      const hurts = !isHazardCalm(state, 0) && isHazardActive(hazard, hazardTick(state, 0));
      expect(pose.stage === 'active').toBe(hurts);
      if (state.tick < until) expect(pose.stage).toBe('idle');
      if (state.tick < until || rested) {
        if (pose.stage === 'idle') expect(threatOf(pose, 1)[1]).toBe(0);
      }
      rested = state.tick < until;
      if (pose.stage === 'warning') warned = Math.min(warned, state.tick);
      if (!hurts || state.tick < until) continue;
      expect(state.tick - warned).toBeGreaterThanOrEqual(Math.min(20, warnTicks || 20));
      return;
    }
    throw new Error('It never came back');
  });
});

it.each(['peliqueiro', 'chelo'] as const)('shows %s from its warning until the end of its way, and nowhere else', (kind) => {
  const level = generateLevel('normal', 5, 1);
  const index = level.hazards.findIndex((hazard) => hazard.kind === kind);
  const state = createMatch(level, { players: 1, round: 1 });
  const vision = new Vision(level.size);
  vision.openWide();
  const material = new MeshBasicMaterial();
  const stage = new HazardStage(level, vision, { cloakroom: new Cloakroom(material), toy: material });
  for (const _ of stage.build());
  const { period, warnTicks } = HAZARD_VARIANTS[level.hazards[index].variant];
  const ways = new Set<string>();
  let seen = 0;
  let since = 0;
  let wasExpected = false;
  state.tick = 0;
  for (let tick = 0; tick < period; tick++) {
    stepMatch(level, state, [IDLE_INPUT]);
    stage.update(state, state.movers, state.tick / TICK_RATE, 1 / TICK_RATE, 1000);
    const mover = state.movers.find(({ hazard }) => hazard === index)!;
    const isExpected = mover.isActive || poseOfHazard(level, state, index).stage === 'warning';
    since = isExpected === wasExpected ? since + 1 : 0;
    wasExpected = isExpected;
    if (since < 15) continue;
    expect(stage.models[index].group.visible).toBe(isExpected);
    if (!mover.isActive) continue;
    const { x, z } = stage.models[index].group.position;
    expect([x, z]).toEqual([mover.x, mover.z]);
    ways.add(`${Math.round(x)},${Math.round(z)}`);
    seen += 1;
  }
  expect(ways.size).toBeGreaterThan(10);
  expect(seen).toBeLessThan(period - warnTicks);
  stage.dispose();
});

it('draws the steam of a neighbour in one go and forgets what is no longer there', () => {
  const heap = new TrinketHeap(new MeshBasicMaterial());
  const puff = { kind: 'puff', at: [0, 1, 0], turn: [0, 0, 0], size: 1 } as const;
  heap.show(Array.from({ length: 9 }, () => puff));
  expect(heap.group.children).toHaveLength(1);
  const [pile] = heap.group.children as InstancedMesh[];
  expect(pile.count).toBe(9);
  expect(pile.morphTargetInfluences).toHaveLength(pile.geometry.morphAttributes.position!.length);
  heap.show([puff, { ...puff, size: 0 }]);
  expect(pile.count).toBe(1);
  heap.show([]);
  expect(pile.visible).toBe(false);
  heap.dispose();
});
