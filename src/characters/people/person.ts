import type { Sculpt } from '../Sculpt';
import type { Outfit } from '../wardrobe/pieces';

export type PersonId = 'maruxa' | 'dorinda' | 'suso';

export interface Person {
  name: string;
  trade: string;
  skin: number;
  outfit: Outfit;
  head(sculpt: Sculpt): void;
  prop(sculpt: Sculpt, outfit: Outfit): void;
}
