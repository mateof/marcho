import type { Sculpt, Skin } from '../Sculpt';

export const HEADS = ['straw', 'witch', 'beanie', 'kerchief', 'bun', 'monteira'] as const;
export const BODIES = ['farmer', 'witch', 'neoprene', 'miller', 'fishwife', 'piper'] as const;
export const EXTRAS = ['potatoes', 'lantern', 'barnacles', 'sieve', 'fish', 'bagpipe'] as const;
export const SHOES = ['clogs', 'boots', 'booties', 'slippers', 'wellies', 'gaiters'] as const;
export const THREADS = ['wool', 'net', 'rope', 'corn'] as const;

export type HeadId = (typeof HEADS)[number];
export type BodyId = (typeof BODIES)[number];
export type ExtraId = (typeof EXTRAS)[number];
export type ShoesId = (typeof SHOES)[number];
export type ThreadId = (typeof THREADS)[number];

export interface Outfit {
  head: HeadId;
  body: BodyId;
  extra: ExtraId;
  shoes: ShoesId;
  thread: ThreadId;
}

export interface Mend {
  turn: number;
  height: number;
  x: number;
  z: number;
  slope: number;
  bone: Skin;
}

export interface BodyPiece {
  belly: number;
  spine: number;
  mend: Mend;
  build(sculpt: Sculpt, skin: number): void;
}

export type Piece = (sculpt: Sculpt) => void;
export type HeadPiece = (sculpt: Sculpt, hair: Hair) => void;

export interface Hair {
  color: number;
  streak: number;
}
export type FittedPiece = (sculpt: Sculpt, body: BodyPiece) => void;
export type CarriedPiece = (sculpt: Sculpt, body: BodyPiece, drawn: boolean) => void;
