import { expect, it } from 'vitest';
import { botInput, createBot } from '../../../src/sim/ai/bots';
import { stepMatch } from '../../../src/sim/match';
import type { PlayerInput } from '../../../src/sim/types';
import { convoyOf, sceneIn, sideStreetOf, standOn, waitForDeparture } from '../../support/scene';

const SEEDS = 30;
const MOST_TURNS = 3;

function areOpposite(one: PlayerInput, other: PlayerInput): boolean {
  return one.x * other.x + one.z * other.z < 0;
}

it.each(['chelo', 'peliqueiro'] as const)('a rival makes up its mind once before %s, instead of shaking', (kind) => {
  let met = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const scene = sceneIn('normal', seed, 1);
    const { level, state, players } = scene;
    const { index, track } = convoyOf(scene, kind);
    const step = track.findIndex((_, at) => at >= 2 && sideStreetOf(scene, track, at) !== undefined);
    if (step < 0) continue;
    const [player] = players;
    standOn(scene, player, track[step]);
    waitForDeparture(scene, index);
    const mind = createBot(level, 'normal', 0);
    let last: PlayerInput | null = null;
    let turns = 0;
    for (let tick = 0; tick < 240; tick++) {
      const input = botInput(level, state, 0, mind);
      if (last && areOpposite(last, input)) turns += 1;
      last = input;
      stepMatch(level, state, [input]);
    }
    expect(turns, `seed ${seed}`).toBeLessThanOrEqual(MOST_TURNS);
    met += 1;
  }
  expect(met).toBeGreaterThan(SEEDS / 3);
});
