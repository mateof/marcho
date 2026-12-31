import { BODIES, EXTRAS, HEADS, type Outfit, SHOES, THREADS } from '../../src/characters/wardrobe/pieces';

export function outfits(): Outfit[] {
  return HEADS.flatMap((head) => BODIES.flatMap((body) => EXTRAS.flatMap((extra) => SHOES.flatMap((shoes) => THREADS.map((thread) => ({ head, body, extra, shoes, thread }))))));
}
