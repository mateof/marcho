import { EAST, NORTH, opposite, type Side, SOUTH, STEP_X, STEP_Z, WEST } from '../sim/maze/grid';
import { cellAt, centreX, centreZ } from '../sim/space';
import { INPUT_RANGE } from '../sim/tuning';
import type { Level, PlayerInput, PlayerState } from '../sim/types';
import { hasPassage } from '../sim/walls';

const TURN_MEMORY_TICKS = 21;
const TURNING_ROOM = 0.8;

interface Turn {
  side: Side;
  ticks: number;
}

export function sideTowards(x: number, y: number): Side {
  if (Math.abs(x) > Math.abs(y)) return x > 0 ? EAST : WEST;
  return y > 0 ? SOUTH : NORTH;
}

export class ThumbRunner {
  private heading: Side | null = null;
  private turn: Turn | null = null;
  private tick = 0;

  swipe(side: Side): void {
    if (this.heading === null || side === this.heading || side === opposite(this.heading)) {
      this.heading = side;
      this.turn = null;
    } else this.turn = { side, ticks: TURN_MEMORY_TICKS };
  }

  brake(): void {
    this.heading = null;
    this.turn = null;
  }

  follow(level: Level, player: PlayerState, tick: number): void {
    const elapsed = Math.max(0, tick - this.tick);
    this.tick = tick;
    if (player.mode !== 'running') this.brake();
    if (this.heading === null) return;
    const cell = cellAt(level.size, player.x, player.z);
    if (cell < 0) return;
    const past =
      (player.x - centreX(level.size, cell)) * STEP_X[this.heading] + (player.z - centreZ(level.size, cell)) * STEP_Z[this.heading];
    const goesOn = hasPassage(level, cell, this.heading);
    if (this.turn && Math.abs(past) < TURNING_ROOM && hasPassage(level, cell, this.turn.side)) {
      this.heading = this.turn.side;
      this.turn = null;
      return;
    }
    if (this.turn && goesOn) {
      this.turn.ticks -= elapsed;
      if (this.turn.ticks <= 0) this.turn = null;
    }
    if (!goesOn && past >= 0) this.brake();
  }

  get lean(): Pick<PlayerInput, 'x' | 'z'> {
    if (this.heading === null) return { x: 0, z: 0 };
    return { x: STEP_X[this.heading] * INPUT_RANGE, z: STEP_Z[this.heading] * INPUT_RANGE };
  }
}
