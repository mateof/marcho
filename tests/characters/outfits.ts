import { sculptPerson } from '../../src/characters/CharacterModel';
import { PEOPLE, type PersonId } from '../../src/characters/people';
import type { Detail } from '../../src/characters/Sculpt';
import { BODIES, EXTRAS, HEADS, type Outfit, SHOES, THREADS } from '../../src/characters/wardrobe/pieces';

const SLOTS = { head: HEADS, body: BODIES, extra: EXTRAS, shoes: SHOES, thread: THREADS } as const;

export function outfits(): Outfit[] {
  return HEADS.flatMap((head) => BODIES.flatMap((body) => EXTRAS.flatMap((extra) => SHOES.flatMap((shoes) => THREADS.map((thread) => ({ head, body, extra, shoes, thread }))))));
}

export function trianglesOf(id: PersonId, detail: Detail): (outfit: Outfit) => number {
  const own = PEOPLE[id].outfit;
  const base = sculptPerson(id, own, detail).triangles;
  const changes = new Map<string, number>();
  for (const [slot, pieces] of Object.entries(SLOTS)) {
    for (const piece of pieces) changes.set(`${slot}:${piece}`, sculptPerson(id, { ...own, [slot]: piece }, detail).triangles - base);
  }
  return (outfit) => Object.entries(outfit).reduce((total, [slot, piece]) => total + (changes.get(`${slot}:${piece}`) ?? Number.NaN), base);
}

export const heaviestOutfit = (cost: (outfit: Outfit) => number): Outfit => outfits().reduce((heaviest, outfit) => (cost(outfit) > cost(heaviest) ? outfit : heaviest));
