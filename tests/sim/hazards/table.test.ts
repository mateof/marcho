import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HAZARD_VARIANTS,
  hazardPose,
  hazardTouches,
  isHazardActive,
  MECHANIC_IDS,
  MECHANICS,
  mechanicOf,
  VARIANT_IDS,
} from '../../../src/sim/hazards';

const FOLDER = join(import.meta.dirname, '../../../src/sim/hazards/mechanics');
const BITES_ON_CONTACT = VARIANT_IDS.filter((variant) => {
  const { drag, isGreeter } = mechanicOf(variant);
  return !drag && !isGreeter && !HAZARD_VARIANTS[variant].roams;
});

describe('the hazard table', () => {
  it('lists every mechanic that has a file, and no other', () => {
    const files = readdirSync(FOLDER).map((name) => name.replace('.ts', ''));
    expect([...MECHANIC_IDS].sort()).toEqual(files.sort());
  });

  it('gives each variant its own name', () => {
    const names = MECHANIC_IDS.flatMap((mechanic) => Object.keys(MECHANICS[mechanic].variants));
    expect(new Set(names).size).toBe(names.length);
  });
});

describe.each(BITES_ON_CONTACT)('%s', (variant) => {
  const { period, warnTicks } = HAZARD_VARIANTS[variant];
  const clock = { variant, offset: 0 };

  it('touches only inside its reach, only while active unless its body is always there, and at some moment', () => {
    const { reach, isAlwaysThere = false } = mechanicOf(variant);
    let touches = 0;
    for (let tick = 0; tick < period; tick++) {
      expect(hazardTouches(clock, tick, reach, 0, 0)).toBe(false);
      for (const along of [-reach / 2, 0, reach / 2]) {
        if (!hazardTouches(clock, tick, along, 0, 0)) continue;
        touches += 1;
        expect(isAlwaysThere || isHazardActive(clock, tick)).toBe(true);
      }
    }
    expect(touches).toBeGreaterThan(0);
  });

  it('warns for at least half a second before it bites, unless its movement is always in sight', () => {
    const beforeTheBite = Array.from({ length: warnTicks + 1 }, (_, tick) => hazardPose(clock, period - warnTicks - 1 + tick).stage);
    if (warnTicks > 0) expect(beforeTheBite).toEqual(['idle', ...new Array<string>(warnTicks).fill('warning')]);
    if (warnTicks > 0) expect(warnTicks).toBeGreaterThanOrEqual(30);
    else expect(HAZARD_VARIANTS[variant].mechanic).toBe('bar');
  });
});
