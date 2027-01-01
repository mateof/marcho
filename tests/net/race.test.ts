import { expect, it } from 'vitest';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { DIFFICULTIES } from '../../src/sim/types';
import { raceOf } from '../support/fakeRoom';
import { OnlineTable } from '../support/onlineRace';

const ROUND_TRIPS = [50, 100, 200];

const RACES = PLAYABLE_MAPS.flatMap((map, turn) => DIFFICULTIES.map((difficulty, index) => [map, difficulty, ROUND_TRIPS[(turn + index) % ROUND_TRIPS.length]] as const));

it.each(RACES)('ends the same race for four people in %s, %s, with %i ms there and back, uneven and with stops of a second', (map, difficulty, roundTrip) => {
  const weather = { roundTrip, jitter: 50, stallEvery: 15_000, stallLasts: 1000 };
  const table = new OnlineTable(raceOf({ map, difficulty, seed: 5 + roundTrip }, 4), [weather, weather, weather, weather], roundTrip);
  table.finish();
  const [first, ...others] = table.endings();
  expect(first.order).toHaveLength(4);
  for (const other of others) expect(other).toEqual(first);
  expect(table.clients.map(({ link }) => link.hasDiverged)).toEqual([false, false, false, false]);
});
