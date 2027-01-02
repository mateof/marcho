import type { Outfit } from '../characters/wardrobe/pieces';
import type { OnlineRoom } from '../net/OnlineRoom';
import type { TrickRules } from '../sim/tricks/types';
import type { Level, MapId, MatchState, PlayerInput, SimEvent as MatchEvent } from '../sim/types';

export interface MatchSeat {
  character: string;
  name?: string;
  outfit?: Outfit;
  skill: 'easy' | 'normal' | 'hard' | null;
}

export interface MatchSetup {
  map: MapId;
  difficulty: 'easy' | 'normal' | 'hard';
  seed: number;
  round: number;
  courtesyTicks?: number;
  rules: TrickRules;
  seats: readonly MatchSeat[];
  own?: number;
  link?: OnlineRoom;
}

export type FreeScene = 'backdrop' | 'overview' | 'race';

export interface GameView {
  prepare(setup: MatchSetup, onProgress: (share: number) => void): Promise<void>;
  start(): void;
  setPaused(paused: boolean): void;
  skipOverview(): void;
  watch(seat: number | null): void;
  setInput(input: PlayerInput): void;
  onEvents(listener: (events: readonly MatchEvent[], state: MatchState, level: Level) => void): () => void;
  onFrame(listener: (state: MatchState, level: Level) => void): () => void;
  showBackdrop(): void;
  setFreeArea(scene: FreeScene, area: DOMRect): void;
  setCovered(areas: readonly DOMRect[]): void;
  showCharacter(character: string, outfit: Outfit | undefined, area: DOMRect): void;
  resize(): void;
  setReducedMotion(reduced: boolean): void;
  dispose(): void;
}
