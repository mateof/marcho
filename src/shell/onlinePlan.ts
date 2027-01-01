import { PEOPLE, type PersonId, PERSON_IDS } from '../characters/people';
import type { Mate } from '../net/OnlineRoom';
import { HIGHEST_ROUND, MOST_PEOPLE, type OnlineOptions, type OnlineRace, type OnlineSeat } from '../net/shared';
import { nextRandom } from '../sim/random';
import { TICK_RATE } from '../sim/tuning';
import type { MapId } from '../sim/types';
import { LONGEST_NAME } from '../storage/names';
import type { Settings } from '../storage/profile';
import { pickMap } from './plan';

export const LEAST_PEOPLE = 2;

export function optionsFrom({ map, difficulty, lastCall, slaps, items }: Settings): OnlineOptions {
  return { map, difficulty, lastCall, slaps, items, machines: '0' };
}

export function inOrder(mates: readonly Mate[]): Mate[] {
  const canRace = ({ online, mine }: Mate): number => (online && mine ? 0 : 1);
  return [...mates].sort((one, other) => canRace(one) - canRace(other) || one.seat - other.seat);
}

export function racersOf(mates: readonly Mate[]): Mate[] {
  return inOrder(mates).filter(({ online, mine }) => online && mine !== null);
}

export function machinesFor({ machines }: OnlineOptions, people: number): number {
  return Math.max(0, Math.min(Number(machines), MOST_PEOPLE - people));
}

export function namesOf(mates: readonly Mate[]): ReadonlyMap<string, string> {
  const taken = new Set<string>();
  const names = new Map<string, string>();
  for (const { id, mine } of inOrder(mates)) {
    const name = mine?.name ?? '';
    let shown = name;
    for (let turn = 2; name && taken.has(shown.toLowerCase()); turn++) shown = `${[...name].slice(0, LONGEST_NAME - 2).join('').trim()} ${turn}`;
    taken.add(shown.toLowerCase());
    names.set(id, shown);
  }
  return names;
}

export function roundAfter(round: number): number {
  return round < HIGHEST_ROUND ? round + 1 : 0;
}

export function planRace(mates: readonly Mate[], options: OnlineOptions, seed: number, round: number, previous: MapId | null): OnlineRace {
  const racers = racersOf(mates);
  const names = namesOf(mates);
  const people = racers.map(({ id, seat, mine }): OnlineSeat => ({ character: mine!.character, outfit: mine!.outfit, name: names.get(id), skill: null, room: seat, person: id }));
  const taken = new Set<PersonId>(people.map(({ character }) => character));
  const source = { seed };
  const machines = PERSON_IDS.filter((id) => !taken.has(id))
    .map((id) => ({ id, order: nextRandom(source) }))
    .sort((one, other) => one.order - other.order)
    .slice(0, machinesFor(options, people.length))
    .map(({ id }): OnlineSeat => ({ character: id, outfit: PEOPLE[id].outfit, skill: options.difficulty, room: null, person: null }));
  return {
    map: pickMap(options.map, previous),
    difficulty: options.difficulty,
    seed,
    round,
    courtesyTicks: Number(options.lastCall) * TICK_RATE,
    rules: { slaps: options.slaps, items: options.items },
    seats: [...people, ...machines],
  };
}
