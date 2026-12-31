import { expect, it } from 'vitest';
import { measureCrossing } from '../../tools/balance/crossings';
import { HAZARD_VARIANTS, VARIANT_IDS } from '../../src/sim/hazards';
import { DIFFICULTIES } from '../../src/sim/types';

const ROUNDS = 6;
const DELAY_TOLERANCE = 3;
const FAILS_TOLERANCE = 0.05;
const MEASURED = VARIANT_IDS.filter((variant) => !HAZARD_VARIANTS[variant].roams);

const COST_PARTS = 5;

export function studyCosts(part: number): void {
  const variants = MEASURED.filter((_, index) => index % COST_PARTS === part);

  it.each(variants)('%s records the cost that the simulation measures for the three skills', (variant) => {
    for (const skill of DIFFICULTIES) {
      const measured = measureCrossing(variant, skill, ROUNDS);
      const recorded = HAZARD_VARIANTS[variant].costs[skill];
      expect(Math.abs(measured.delay - recorded.delay), `${skill} delay`).toBeLessThanOrEqual(DELAY_TOLERANCE);
      expect(Math.abs(measured.fails - recorded.fails), `${skill} fails`).toBeLessThanOrEqual(FAILS_TOLERANCE);
    }
  });
}
