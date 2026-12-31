import { expect, it } from 'vitest';
import { HAZARD_VARIANTS, VARIANT_IDS } from '../../../src/sim/hazards';
import { generateLevel } from '../../../src/sim/maze/generate';
import { DIFFICULTIES } from '../../../src/sim/types';
import { roundOf } from '../../../tools/balance/rounds';

const LEVELS = 60;

it.each(DIFFICULTIES)('every variant that declares itself for %s appears in its mazes, and no other', (difficulty) => {
  const placed = new Set(
    Array.from({ length: LEVELS }, (_, seed) => generateLevel(difficulty, seed + 1, roundOf(seed + 1))).flatMap(({ hazards }) =>
      hazards.map(({ variant }) => variant),
    ),
  );
  const declared = VARIANT_IDS.filter((id) => HAZARD_VARIANTS[id].difficulties.includes(difficulty));
  expect([...placed].sort()).toEqual([...declared].sort());
});
