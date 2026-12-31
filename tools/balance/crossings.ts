import { decide } from '../../src/sim/ai/driver';
import { createMind } from '../../src/sim/ai/mind';
import { observe } from '../../src/sim/ai/view';
import { HAZARD_VARIANTS, type HazardVariantId } from '../../src/sim/hazards';
import type { CrossingCost } from '../../src/sim/hazards/mechanic';
import { createMatch, stepMatch } from '../../src/sim/match';
import { STRAIGHT_TICKS_PER_CELL } from '../../src/sim/maze/routeCost';
import { MATCH, PENALTY } from '../../src/sim/tuning';
import type { Difficulty } from '../../src/sim/types';
import { corridorWith, KNOT_STEPS } from './corridor';

const PHASE_STEP = 3;
const KNOT_COST = PENALTY.knotTicks + KNOT_STEPS * STRAIGHT_TICKS_PER_CELL;

function runCorridor(variant: HazardVariantId | null, offset: number, skill: Difficulty, seed: number) {
  const level = corridorWith(variant, offset, 'normal');
  const state = createMatch(level, { players: 1 });
  state.tick = 0;
  const mind = createMind(level, skill, seed);
  mind.sureOfTheWay = true;
  let lost = 0;
  let fails = 0;
  while (!state.over && state.tick < MATCH.limitTicks) {
    stepMatch(level, state, [decide(mind, observe(level, state, 0))]);
    for (const event of state.events) {
      if (event.type !== 'stun' && event.type !== 'reel' && event.type !== 'shove') continue;
      fails += 1;
      lost += event.type !== 'reel' ? PENALTY.stunTicks : KNOT_COST;
    }
  }
  return { ticks: state.tick, lost, fails };
}

export function measureCrossing(variant: HazardVariantId, skill: Difficulty, rounds: number): CrossingCost {
  const free = runCorridor(null, 0, skill, 1).ticks;
  let delay = 0;
  let fails = 0;
  let count = 0;
  for (let round = 0; round < rounds; round++) {
    for (let offset = round % PHASE_STEP; offset < HAZARD_VARIANTS[variant].period; offset += PHASE_STEP) {
      const result = runCorridor(variant, offset, skill, Math.imul(offset + 1, 7919) + round);
      delay += result.ticks - free - result.lost;
      fails += result.fails;
      count += 1;
    }
  }
  return { delay: Math.round(delay / count), fails: Math.round((fails / count) * 100) / 100 };
}
