import { expect, it } from 'vitest';
import { createMatch, stepMatch } from '../../../src/sim/match';
import { seatOn } from '../../../src/sim/slides';
import { centreX } from '../../../src/sim/space';
import { grant } from '../../../src/sim/tricks/effects';
import { TRICK_LIMITS } from '../../../src/sim/tricks/tables';
import { EFFECT_IDS } from '../../../src/sim/tricks/types';
import type { PlayerState } from '../../../src/sim/types';
import { EASTWARDS, STILL } from '../../support/arena';
import { arenaWithSlide } from '../../support/slideArena';
import { ALL_TRICKS, bodyAt } from '../../support/trickArena';

const COURTESY = 200;

it.each<[string, (late: PlayerState) => void]>([
  ...EFFECT_IDS.map((id): [string, (late: PlayerState) => void] => [id, (late) => grant(late, id)]),
  ['a slide', (late) => Object.assign(late, { slide: seatOn(0) })],
])('ends on time and leaves inside whoever is still under %s, with a shell in the air', (_, trouble) => {
  const { level, mouth } = arenaWithSlide('park');
  const state = createMatch(level, { players: 2, gulls: 'none', rules: ALL_TRICKS, courtesyTicks: COURTESY });
  state.tick = TRICK_LIMITS.calmTicks;
  state.tricks!.baskets = [];
  const [first, late] = state.players;
  Object.assign(first, { x: centreX(level.size, level.exits[0].cell), z: 0 });
  Object.assign(late, { x: centreX(level.size, mouth), z: 0 });
  while (first.finishedAt === null) stepMatch(level, state, [EASTWARDS, STILL]);
  while (state.tick < first.finishedAt + COURTESY - 3) stepMatch(level, state, [STILL, STILL]);
  trouble(late);
  state.tricks!.bodies.push({ ...bodyAt(late.x - 3, 0), trick: 'vieira', by: 0, vx: 0.01, bouncesLeft: 3 });
  while (!state.over) stepMatch(level, state, [STILL, STILL]);
  expect(state.tick - first.finishedAt).toBe(COURTESY);
  expect([late.finishedAt, late.exit]).toEqual([null, null]);
});
