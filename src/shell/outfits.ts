import { PEOPLE, PERSON_IDS, type PersonId } from '../characters/people';
import { BODIES, EXTRAS, HEADS, type Outfit, SHOES, THREADS } from '../characters/wardrobe/pieces';
import { nextRandom, type RandomSource } from '../sim/random';

export const PIECES = { head: HEADS, body: BODIES, extra: EXTRAS, shoes: SHOES, thread: THREADS } as const;
export type Slot = keyof typeof PIECES;
export const SLOTS = Object.keys(PIECES) as Slot[];

export function parsePerson(value: unknown): PersonId {
  return PERSON_IDS.find((id) => id === value) ?? PERSON_IDS[0];
}

export function parseOutfit(value: unknown, person: PersonId): Outfit {
  const saved = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const own = PEOPLE[person].outfit;
  const known = SLOTS.map((slot) => [slot, (PIECES[slot] as readonly string[]).find((id) => id === saved[slot]) ?? own[slot]]);
  return Object.fromEntries(known) as unknown as Outfit;
}

export function withPiece(outfit: Outfit, slot: Slot, step: number): Outfit {
  const options: readonly string[] = PIECES[slot];
  const next = (options.indexOf(outfit[slot]) + step + options.length) % options.length;
  return { ...outfit, [slot]: options[next] };
}

export function randomOutfit(source: RandomSource): Outfit {
  const picked = SLOTS.map((slot) => [slot, PIECES[slot][Math.floor(nextRandom(source) * PIECES[slot].length)]]);
  return Object.fromEntries(picked) as unknown as Outfit;
}
