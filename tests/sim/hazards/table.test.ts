import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HAZARD_VARIANTS,
  hazardPose,
  hazardTouches,
  MECHANIC_IDS,
  MECHANICS,
  mechanicOf,
  VARIANT_IDS,
} from '../../../src/sim/hazards';
import { generateLevel } from '../../../src/sim/maze/generate';
import { DIFFICULTIES } from '../../../src/sim/types';

const FOLDER = join(import.meta.dirname, '../../../src/sim/hazards/mechanics');
const LEVELS = 40;

describe('the hazard table', () => {
  it('lists every mechanic that has a file, and no other', () => {
    const files = readdirSync(FOLDER).map((name) => name.replace('.ts', ''));
    expect([...MECHANIC_IDS].sort()).toEqual(files.sort());
  });

  it('gives each variant its own name', () => {
    const names = MECHANIC_IDS.flatMap((mechanic) => Object.keys(MECHANICS[mechanic].variants));
    expect(new Set(names).size).toBe(names.length);
  });

  it('places every variant in the mazes of the difficulties it declares', () => {
    for (const difficulty of DIFFICULTIES) {
      const placed = new Set(
        Array.from({ length: LEVELS }, (_, seed) => generateLevel(difficulty, seed + 1)).flatMap(({ hazards }) =>
          hazards.map(({ variant }) => variant),
        ),
      );
      const declared = VARIANT_IDS.filter((id) => HAZARD_VARIANTS[id].difficulties.includes(difficulty));
      expect([...placed].sort()).toEqual([...declared].sort());
    }
  });
});

describe.each(VARIANT_IDS)('%s', (variant) => {
  const { period, activeTicks, warnTicks } = HAZARD_VARIANTS[variant];
  const clock = { variant, offset: 0 };

  it('touches only inside its reach, only while active, and at some moment', () => {
    const { reach } = mechanicOf(variant);
    let touches = 0;
    for (let tick = 0; tick < period; tick++) {
      expect(hazardTouches(clock, tick, reach, 0, 0)).toBe(false);
      for (const along of [-reach / 2, 0, reach / 2]) {
        if (!hazardTouches(clock, tick, along, 0, 0)) continue;
        touches += 1;
        expect(tick).toBeLessThan(activeTicks);
      }
    }
    expect(touches).toBeGreaterThan(0);
  });

  it('warns for at least half a second before it bites, unless its movement is always in sight', () => {
    const stages = Array.from({ length: period }, (_, tick) => hazardPose(clock, tick).stage);
    expect(stages.filter((stage) => stage === 'warning')).toHaveLength(warnTicks);
    if (warnTicks > 0) expect(warnTicks).toBeGreaterThanOrEqual(30);
    else expect(HAZARD_VARIANTS[variant].mechanic).toBe('bar');
  });
});
