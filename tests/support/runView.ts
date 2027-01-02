import type { MatchSetup } from '../../src/game/contract';
import { levelFor } from '../../src/game/MatchRun';
import { OnlineRun } from '../../src/game/OnlineRun';
import type { PlayerInput } from '../../src/sim/types';
import { FakeView } from './fakeView';

export class RunView extends FakeView {
  run: OnlineRun | null = null;
  neverLoads = false;
  private isRunning = false;

  override async prepare(setup: MatchSetup): Promise<void> {
    await super.prepare(setup);
    if (this.neverLoads) await new Promise(() => {});
    this.level = levelFor(setup);
    this.run = new OnlineRun(this.level, setup, setup.link!);
    this.isRunning = false;
  }

  override start(): void {
    super.start();
    this.isRunning = true;
  }

  override setPaused(paused: boolean): void {
    super.setPaused(paused);
    if (paused) this.run?.rest();
  }

  override setInput(input: PlayerInput): void {
    super.setInput(input);
    if (this.run) this.run.input = input;
  }

  override showBackdrop(): void {
    super.showBackdrop();
    this.run = null;
  }

  override showCharacter(character: string): void {
    super.showCharacter(character);
    this.run = null;
  }

  tick(seconds: number): void {
    const { run } = this;
    if (!run || !this.isRunning) return;
    const events = run.advance(seconds);
    run.snapshot();
    this.state = run.state;
    if (events.length > 0) this.hear(events, run.state, run.level);
    this.follow(run.state, run.level);
  }
}
