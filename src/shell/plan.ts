import { PERSON_IDS } from '../characters/people';
import type { MatchSetup } from '../game/contract';
import { nextRandom } from '../sim/random';
import type { Profile } from '../storage/profile';

const HIGHEST_SEED = 2 ** 31;

export function freshSeed(): number {
  return Math.floor(Math.random() * HIGHEST_SEED);
}

export function planMatch({ settings, character, outfits }: Profile, seed: number, round: number): MatchSetup {
  const { difficulty, rivals } = settings;
  const source = { seed };
  const others = PERSON_IDS.filter((id) => id !== character)
    .map((id) => ({ id, order: nextRandom(source) }))
    .sort((a, b) => a.order - b.order)
    .slice(0, Number(rivals));
  return {
    difficulty,
    seed,
    round,
    seats: [
      { character, outfit: outfits[character], skill: null },
      ...others.map(({ id }) => ({ character: id, outfit: outfits[id], skill: difficulty })),
    ],
  };
}
