import type { Outfit } from '../characters/wardrobe/pieces.ts';
import type { Level, MatchState, PlayerInput } from '../sim/types.ts';
import type { SimEvent } from '../sim/types.ts';

export interface MatchSeat {
  character: string;
  outfit?: Outfit;
  skill: 'easy' | 'normal' | 'hard' | null;
}

export interface MatchSetup {
  difficulty: 'easy' | 'normal' | 'hard';
  seed: number;
  round: number;
  seats: readonly MatchSeat[];
}

export interface GameView {
  prepare(setup: MatchSetup, onProgress: (share: number) => void): Promise<void>;
  start(): void;
  setPaused(paused: boolean): void;
  skipOverview(): void;
  setInput(input: PlayerInput): void;
  onEvents(listener: (events: readonly SimEvent[], state: MatchState, level: Level) => void): () => void;
  onFrame(listener: (state: MatchState, level: Level) => void): () => void;
  showBackdrop(): void;
  showCharacter(character: string, outfit: Outfit | undefined, area: DOMRect): void;
  resize(): void;
  setReducedMotion(reduced: boolean): void;
  dispose(): void;
}
