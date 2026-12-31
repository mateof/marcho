import type { Sculpt } from '../Sculpt';

export const HEADS = ['straw', 'witch', 'beanie'] as const;
export const BODIES = ['farmer', 'witch', 'neoprene'] as const;
export const EXTRAS = ['potatoes', 'lantern', 'barnacles'] as const;
export const SHOES = ['clogs', 'boots', 'booties'] as const;
export const THREADS = ['wool', 'net', 'rope'] as const;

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

export interface BodyPiece {
  belly: number;
  spine: number;
  build(sculpt: Sculpt, skin: number): void;
}

export type Piece = (sculpt: Sculpt) => void;
export type FittedPiece = (sculpt: Sculpt, body: BodyPiece) => void;
export type CarriedPiece = (sculpt: Sculpt, body: BodyPiece, drawn: boolean) => void;
