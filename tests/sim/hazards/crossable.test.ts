import { describe, expect, it } from 'vitest';
import { corridorWith } from '../../../tools/balance/corridor';
import { HAZARD_VARIANTS, type HazardVariantId, mechanicOf, VARIANT_IDS } from '../../../src/sim/hazards';
import { createMatch, stepMatch } from '../../../src/sim/match';
import { centreX } from '../../../src/sim/space';
import { INPUT_RANGE } from '../../../src/sim/tuning';

const RUN_UP = 1.5;
const LONGEST_CROSSING = 120;
const LATEST_JUMP = 60;
const JUMP_PHASE_STEP = 12;
const THUMB_TICKS = 9;
const NO_JUMP = -1;
const CROSSED_ON_THE_MOVE = VARIANT_IDS.filter((variant) => {
  const { drag, isGreeter } = mechanicOf(variant);
  return !drag && !isGreeter && !HAZARD_VARIANTS[variant].roams;
});

function crosses(variant: HazardVariantId, offset: number, heading: 1 | -1, jumpAt: number): boolean {
  const level = corridorWith(variant, offset, 'hard');
  const state = createMatch(level, { players: 1 });
  const [player] = state.players;
  const [{ cell }] = level.hazards;
  const middle = centreX(level.size, cell);
  const { reach } = mechanicOf(variant);
  state.tick = 0;
  player.x = middle - heading * (reach + RUN_UP);
  player.z = 0;
  player.thread = [cell - heading];
  for (let tick = 0; tick < LONGEST_CROSSING; tick++) {
    stepMatch(level, state, [{ x: heading * INPUT_RANGE, z: 0, jump: tick === jumpAt, act: false, item: false }]);
    if (player.mode !== 'running') return false;
    if ((player.x - middle) * heading > reach) return true;
  }
  return false;
}

function longestRun(results: readonly boolean[]): number {
  let longest = 0;
  let run = 0;
  for (const result of results) {
    run = result ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

describe.each(CROSSED_ON_THE_MOVE)('%s', (variant) => {
  const { period, jumpable, difficulties } = HAZARD_VARIANTS[variant];
  const fewestTicks = difficulties.join() === 'hard' ? 9 : 12;

  it.each([1, -1] as const)('leaves room for a thumb to walk or jump in every cycle, heading %i', (heading) => {
    const walks = Array.from({ length: period }, (_, offset) => crosses(variant, offset, heading, NO_JUMP));
    const widest = longestRun([...walks, ...walks]);
    const { isAlwaysThere } = mechanicOf(variant);
    if (!isAlwaysThere) expect(widest).toBeGreaterThanOrEqual(fewestTicks);
    if (!jumpable || widest > period / 2) return;
    const jumps = walks.flatMap((walk, offset) => {
      if (walk || offset % JUMP_PHASE_STEP !== 0) return [];
      return [longestRun(Array.from({ length: LATEST_JUMP }, (_, tick) => crosses(variant, offset, heading, tick)))];
    });
    const withinReach = jumps.filter((ticks) => ticks >= THUMB_TICKS).length;
    expect(withinReach).toBeGreaterThanOrEqual(jumps.length * (isAlwaysThere ? 0.4 : 0.5));
  });
});
