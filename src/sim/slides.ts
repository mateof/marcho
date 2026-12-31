import type { Level, MatchState, PlayerInput } from './types';

export interface Slide {
  kind: 'park' | 'water';
  path: number[];
}

export interface Turbo {
  cell: number;
  x: number;
  z: number;
}

export interface Sliding {
  slide: number;
  along: number;
  lane: number;
  speed: number;
}

export type RideEvent =
  | { type: 'slideStarts'; player: number; slide: number }
  | { type: 'slideBumps'; player: number; slide: number }
  | { type: 'slideEnds'; player: number; slide: number; isClean: boolean }
  | { type: 'turbo'; player: number; turbo: number };

export interface Rides {
  startsSliding: (level: Level, state: MatchState, index: number, fromX: number, fromZ: number) => boolean;
  keepSliding: (level: Level, state: MatchState, index: number, input: PlayerInput) => void;
  meetTurbos: (level: Level, state: MatchState) => void;
}

export const RIDES: Rides = {
  startsSliding: () => false,
  keepSliding: () => {},
  meetTurbos: () => {},
};
