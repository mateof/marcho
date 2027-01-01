import type { GameView, MatchSetup } from '../../src/game/contract';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import type { Level, MatchState, PlayerInput } from '../../src/sim/types';

type EventListener = Parameters<GameView['onEvents']>[0];
type FrameListener = Parameters<GameView['onFrame']>[0];

export class FakeView implements GameView {
  readonly setups: MatchSetup[] = [];
  readonly scenes: string[] = [];
  paused = true;
  failing: Error | null = null;
  input: PlayerInput | null = null;
  level: Level = generateLevel('easy', 1);
  state: MatchState = createMatch(this.level, { players: 3, round: 0 });
  hear: EventListener = () => {};
  follow: FrameListener = () => {};

  async prepare(setup: MatchSetup): Promise<void> {
    this.setups.push(setup);
    if (this.failing) throw this.failing;
    this.state = createMatch(this.level, { players: setup.seats.length, round: 0, rules: setup.rules });
  }
  start(): void {
    this.paused = false;
  }
  setPaused(paused: boolean): void {
    this.paused = paused;
  }
  skipOverview(): void {
    this.scenes.push('skipped');
  }
  watched: number | null = null;
  watch(seat: number | null): void {
    this.watched = seat;
  }
  setInput(input: PlayerInput): void {
    this.input = input;
  }
  onEvents(listener: EventListener): () => void {
    this.hear = listener;
    return () => {};
  }
  onFrame(listener: FrameListener): () => void {
    this.follow = listener;
    return () => {};
  }
  showBackdrop(): void {
    this.scenes.push('backdrop');
  }
  covered: readonly unknown[] = [];
  setFreeArea(): void {}
  setCovered(areas: readonly unknown[]): void {
    this.covered = areas;
  }
  showCharacter(character: string): void {
    this.scenes.push(character);
  }
  resize(): void {}
  setReducedMotion(): void {}
  dispose(): void {}
}
