import { PERSON_IDS } from '../characters/people';
import type { MatchSetup } from '../game/contract';
import { PLAYABLE_MAPS } from '../sim/maps';
import { nextRandom } from '../sim/random';
import { TICK_RATE } from '../sim/tuning';
import type { MapId } from '../sim/types';
import type { MapChoice, Profile } from '../storage/profile';

const HIGHEST_SEED = 2 ** 31;

export function freshSeed(): number {
  return Math.floor(Math.random() * HIGHEST_SEED);
}

export function pickMap(choice: MapChoice, previous: MapId | null): MapId {
  if (choice !== 'random') return choice;
  const others = PLAYABLE_MAPS.filter((id) => id !== previous);
  const options = others.length > 0 ? others : PLAYABLE_MAPS;
  return options[Math.floor(Math.random() * options.length)];
}

export function planMatch({ settings, character, outfits }: Profile, map: MapId, seed: number, round: number): MatchSetup {
  const { difficulty, rivals, lastCall, slaps, items } = settings;
  const source = { seed };
  const others = PERSON_IDS.filter((id) => id !== character)
    .map((id) => ({ id, order: nextRandom(source) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, Number(rivals));
  return {
    map,
    difficulty,
    seed,
    round,
    courtesyTicks: Number(lastCall) * TICK_RATE,
    rules: { slaps, items },
    seats: [
      { character, outfit: outfits[character], skill: null },
      ...others.map(({ id }) => ({ character: id, outfit: outfits[id], skill: difficulty })),
    ],
  };
}
