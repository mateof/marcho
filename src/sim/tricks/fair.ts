import { GENTLE_ROUNDS, wholeRound } from '../cast';
import { nextRandom } from '../random';
import type { Level } from '../types';
import { FAIR_ROWS, FIRST_FAIR, SPECIALITIES } from './tables';
import type { ItemId } from './types';

const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
const ORDER_SEED = 69621;

export function fairOf({ map, difficulty, round }: Pick<Level, 'map' | 'difficulty' | 'round'>): ItemId[] {
  const race = wholeRound(round) - (difficulty === 'easy' ? GENTLE_ROUNDS : 0);
  if (race < 0) return [...FIRST_FAIR];
  const block = Math.floor(race / FAIR_ROWS.length);
  const order = ORDERS[Math.floor(nextRandom({ seed: Math.imul(block + 1, ORDER_SEED) }) * ORDERS.length)];
  const row = FAIR_ROWS[order[race % FAIR_ROWS.length]];
  const { item, spare } = SPECIALITIES[map];
  return [...row, row.includes(item) ? spare : item];
}
