import { EAST, NORTH, opposite, type Side, SOUTH, STEP_X, STEP_Z, WEST } from '../sim/maze/grid';
import { clamp } from '../sim/math';
import { cellAt, centreX, centreZ } from '../sim/space';
import { laneAfterCoasting, sideOfSlide, type Sliding } from '../sim/slides';
import { INPUT_RANGE } from '../sim/tuning';
import type { Level, PlayerInput, PlayerState } from '../sim/types';
import { hasPassage } from '../sim/walls';

const TURN_MEMORY_TICKS = 21;
const TURNING_ROOM = 0.8;
const ON_THE_LANE = 0.1;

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
  private isRiding = false;
  private isHeld = false;
  private uphill: Side | null = null;
  private glide: Side | null = null;
  private lane = 0;
  private laneWanted = 0;
  private tick = 0;

  swipe(side: Side): void {
    if (this.isRiding) {
      this.glide = side;
      this.laneWanted = clamp(Math.round(this.lane) + STEP_X[side] + STEP_Z[side], -1, 1);
      return;
    }
    if (this.heading === null || side === this.heading || side === opposite(this.heading)) {
      this.heading = side;
      this.turn = null;
    } else this.turn = { side, ticks: TURN_MEMORY_TICKS };
  }

  brake(): void {
    this.heading = null;
    this.turn = null;
    this.glide = null;
    this.isHeld = false;
  }

  hold(): void {
    this.glide = null;
    if (!this.isRiding) this.brake();
    this.isHeld = true;
  }

  letGo(): void {
    this.isHeld = false;
  }

  follow(level: Level, player: PlayerState, tick: number): void {
    const elapsed = Math.max(0, tick - this.tick);
    this.tick = tick;
    if (player.mode !== 'running') this.brake();
    if (player.slide) {
      this.ride(level, player.slide);
      return;
    }
    if (this.isRiding && this.isHeld) this.heading = null;
    this.isRiding = false;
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

  private ride(level: Level, sliding: Sliding): void {
    const slide = level.slides[sliding.slide];
    const downhill = sideOfSlide(level.size, slide);
    if (!this.isRiding) {
      this.isRiding = true;
      this.uphill = opposite(downhill);
      this.glide = null;
      this.heading = downhill;
      this.turn = null;
    }
    this.lane = sliding.lane;
    if (this.glide === null || this.glide % 2 === downhill % 2) return;
    const left = (this.laneWanted - laneAfterCoasting(slide.kind, sliding)) * (STEP_X[this.glide] + STEP_Z[this.glide]);
    if (left < ON_THE_LANE) this.glide = null;
  }

  get lean(): Pick<PlayerInput, 'x' | 'z'> {
    const way = this.isRiding ? (this.glide ?? (this.isHeld ? this.uphill : null)) : this.heading;
    if (way === null) return { x: 0, z: 0 };
    return { x: STEP_X[way] * INPUT_RANGE, z: STEP_Z[way] * INPUT_RANGE };
  }
}
