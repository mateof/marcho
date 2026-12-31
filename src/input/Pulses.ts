import type { PlayerInput } from '../sim/types';

const PULSE_TICKS = 3;

export const BUTTONS = ['jump', 'act', 'item'] as const;
export type Button = (typeof BUTTONS)[number];

export class Pulses {
  private readonly startedAt = new Map<Button, number | null>();

  press(button: Button): void {
    this.startedAt.set(button, null);
  }

  clear(): void {
    this.startedAt.clear();
  }

  read(tick: number): Pick<PlayerInput, Button> {
    for (const [button, start] of this.startedAt) {
      if (start === null) this.startedAt.set(button, tick);
      else if (tick - start >= PULSE_TICKS) this.startedAt.delete(button);
    }
    return { jump: this.startedAt.has('jump'), act: this.startedAt.has('act'), item: this.startedAt.has('item') };
  }
}
