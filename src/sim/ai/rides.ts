import { STEP_X, STEP_Z } from '../maze/grid';
import { IDLE_INPUT } from '../match';
import { nextRandom } from '../random';
import { type Bump, freeLanesAt, laneAfterCoasting, sideOfSlide, SLIDE, type Slide } from '../slides';
import { INPUT_RANGE, MAZE } from '../tuning';
import type { PlayerInput } from '../types';
import { type BotMind, skillOf } from './mind';
import type { BotView } from './view';

const LOOKS_AHEAD = 1.3;
const ON_THE_LANE = 0.15;
const PAST = SLIDE.bumpAlong / MAZE.cell;

function laneToTake(mind: BotMind, ride: Slide, basket: Bump | null, row: number, lane: number): number {
  if (mind.swerve?.row === row) return mind.swerve.lane;
  const best = basket?.along === row ? basket.lane : freeLanesAt(ride, row).sort((a, b) => Math.abs(a - lane) - Math.abs(b - lane))[0];
  mind.swerve = { row, lane: nextRandom(mind) < skillOf(mind).distraction ? Math.round(lane) : best };
  return mind.swerve.lane;
}

function slide(mind: BotMind, { self, ride, tricks }: BotView): PlayerInput {
  if (!self.slide || !ride) return IDLE_INPUT;
  const { along, lane } = self.slide;
  const side = sideOfSlide(mind.briefing.size, ride);
  const basket = tricks?.basketOnSlide ?? null;
  const rows = [...ride.bumps, ...(basket ? [basket] : [])].map((bump) => bump.along).filter((row) => row > along - PAST);
  const next = Math.min(...rows);
  const wanted = next - along < LOOKS_AHEAD ? laneToTake(mind, ride, basket, next, lane) : Math.round(lane);
  const gap = wanted - laneAfterCoasting(ride.kind, self.slide);
  if (Math.abs(gap) > ON_THE_LANE) {
    const push = Math.sign(gap) * INPUT_RANGE;
    return STEP_X[side] !== 0 ? { ...IDLE_INPUT, z: push } : { ...IDLE_INPUT, x: push };
  }
  return { ...IDLE_INPUT, x: STEP_X[side] * INPUT_RANGE, z: STEP_Z[side] * INPUT_RANGE };
}

export const RIDE_PLAYS: { slide: (mind: BotMind, view: BotView) => PlayerInput } = { slide };
