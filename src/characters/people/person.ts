import type { Sculpt } from '../Sculpt';
import type { Hair, Outfit } from '../wardrobe/pieces';

export type PersonId = 'maruxa' | 'dorinda' | 'suso' | 'carmina' | 'pura' | 'anxo';

export interface Person {
  name: string;
  trade: string;
  skin: number;
  hair: Hair;
  outfit: Outfit;
  head(sculpt: Sculpt): void;
  prop(sculpt: Sculpt, outfit: Outfit): void;
}
