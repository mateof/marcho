import { mechanicOf } from '../hazards';
import { IDLE_INPUT } from '../match';
import { lengthOf } from '../math';
import { isPlaza, sideBetween, STEP_X, STEP_Z } from '../maze/grid';
import { nextRandom } from '../random';
import { centreX, centreZ } from '../space';
import { INPUT_RANGE, MAZE, PLAYER } from '../tuning';
import type { Hazard, PlayerInput } from '../types';
import { isInAim } from '../weapons';
import { type Approach, bestJump, canRunThrough } from './crossing';
import { type BotMind, type Encounter, remember, skillOf } from './mind';
import { planPath } from './plan';
import type { BotView } from './view';

const BRAKING_ROOM = 0.45;
const DECIDING_ROOM = 1.2;
const HAZARD_LOOKAHEAD = 2;
const FEWEST_REFUSED = 4;
const MOST_REFUSED = 10;
const MISTAKES_TO_LEARN = 3;
const REPLAN_TICKS = 12;
const DOUBT_TICKS = 90;
const LOOK_TICKS = 8;

function towards(view: BotView, x: number, z: number): PlayerInput {
  const gapX = x - view.self.x;
  const gapZ = z - view.self.z;
  const distance = lengthOf(gapX, gapZ);
  if (distance === 0) return IDLE_INPUT;
  return {
    x: Math.round((gapX / distance) * INPUT_RANGE),
    z: Math.round((gapZ / distance) * INPUT_RANGE),
    jump: false,
    act: false,
  };
}

function misjudge(mind: BotMind): number {
  const { timingError } = skillOf(mind);
  return Math.round((nextRandom(mind) + nextRandom(mind) - 1) * timingError);
}

function commit(mind: BotMind): void {
  const goal = mind.path[mind.path.length - 1];
  if (goal === mind.goal || !mind.briefing.exits.some(({ cell }) => cell === goal)) return;
  if (mind.goal !== null) mind.changesOfMind += 1;
  mind.goal = goal;
}

function thinkAtJunction(mind: BotMind, cameFrom: number, tick: number): void {
  if (mind.refusedStep) {
    mind.refusedStep.cellsLeft -= 1;
    if (mind.refusedStep.cellsLeft <= 0) mind.refusedStep = null;
  }
  const [here, next] = mind.path;
  const openCount = [0, 1, 2, 3].filter((side) => (mind.passages[here] >> side) & 1).length;
  if (next === undefined || openCount < 3 || isPlaza(mind.briefing.size, here) || mind.sureOfTheWay) return;
  mind.hesitatesUntil = tick + Math.floor(nextRandom(mind) * skillOf(mind).hesitationTicks);
  const wrongTurn = skillOf(mind).wrongTurn / (1 + mind.mistakenAt.length / MISTAKES_TO_LEARN);
  if (mind.mistakenAt.includes(here) || nextRandom(mind) >= wrongTurn) return;
  const cellsLeft = FEWEST_REFUSED + Math.floor(nextRandom(mind) * (MOST_REFUSED - FEWEST_REFUSED));
  mind.refusedStep = { from: here, to: next, cellsLeft };
  const path = planPath(mind, null, true);
  if (path.length > 1 && path[1] !== cameFrom) {
    mind.path = path;
    mind.mistakenAt.push(here);
  } else mind.refusedStep = null;
}

function updatePath(mind: BotMind, view: BotView): void {
  const isAlarmed = view.chaser !== null && view.chaser.mode !== 'asleep';
  const hasMoved = view.cell !== mind.cell;
  if (!hasMoved && mind.path.length > 1 && !(isAlarmed && view.tick % REPLAN_TICKS === 0)) return;
  const cameFrom = mind.cell;
  mind.cell = view.cell;
  const { zone } = mind.briefing;
  if (hasMoved && !view.self.armed && zone.includes(cameFrom) && !zone.includes(view.cell)) mind.repelled += 1;
  mind.path = planPath(mind, isAlarmed ? view.chaser : null, view.self.armed);
  commit(mind);
  if (hasMoved && !isAlarmed) thinkAtJunction(mind, cameFrom, view.tick);
}

interface HazardAhead {
  hazard: Hazard;
  distance: number;
  heading: 1 | -1;
  across: number;
}

function hazardAhead(mind: BotMind, view: BotView): HazardAhead | null {
  const { size } = mind.briefing;
  const { path } = mind;
  for (let index = 0; index <= HAZARD_LOOKAHEAD && index < path.length; index++) {
    const hazard = mind.hazards[path[index]];
    if (!hazard) continue;
    const from = index === 0 ? path[0] : path[index - 1];
    const to = index === 0 ? path[1] : path[index];
    if (to === undefined) return null;
    const side = sideBetween(size, from, to);
    const heading = (hazard.axis === 'x' ? STEP_X[side] : STEP_Z[side]) > 0 ? 1 : -1;
    const offsetX = view.self.x - centreX(size, hazard.cell);
    const offsetZ = view.self.z - centreZ(size, hazard.cell);
    const along = hazard.axis === 'x' ? offsetX : offsetZ;
    const distance = -along * heading;
    if (distance <= -mechanicOf(hazard.variant).reach) continue;
    return { hazard, distance, heading, across: hazard.axis === 'x' ? offsetZ : offsetX };
  }
  return null;
}

function meet(mind: BotMind, view: BotView, cell: number): Encounter {
  const { encounter } = mind;
  if (encounter?.cell === cell && view.tick < encounter.readyAt + DOUBT_TICKS) return encounter;
  const isDistracted = nextRandom(mind) < skillOf(mind).distraction;
  const fresh = { cell, clockError: misjudge(mind), isDistracted, readyAt: view.tick, hasStopped: false };
  mind.encounter = fresh;
  return fresh;
}

function crossHazard(mind: BotMind, view: BotView, run: PlayerInput): PlayerInput {
  const ahead = hazardAhead(mind, view);
  if (ahead === null) {
    mind.crossing = null;
    mind.encounter = null;
    return run;
  }
  const { hazard, distance, heading, across } = ahead;
  const { cell, variant } = hazard;
  const reach = mechanicOf(variant).reach;
  if (mind.crossing?.cell === cell) return { ...run, jump: view.tick === mind.crossing.jumpAt };
  const stopAt = reach + BRAKING_ROOM;
  if (distance > stopAt + DECIDING_ROOM || distance < reach) return run;
  if (view.self.shieldTicks * PLAYER.speed > distance + reach + MAZE.cell / 4) return run;
  const encounter = meet(mind, view, cell);
  if (encounter.isDistracted) {
    mind.crossing = { cell, jumpAt: null };
    return run;
  }
  if (view.tick >= encounter.readyAt) {
    const speed = Math.max(0, (hazard.axis === 'x' ? view.self.vx : view.self.vz) * heading);
    const approach: Approach = { hazard, tick: view.tick, distance, speed, heading, across };
    if (canRunThrough(approach, encounter.clockError, skillOf(mind).caution)) {
      mind.crossing = { cell, jumpAt: null };
      return run;
    }
    const jumpAfter = bestJump(approach, encounter.clockError);
    if (jumpAfter !== null) {
      mind.crossing = { cell, jumpAt: view.tick + Math.max(0, jumpAfter + misjudge(mind)) };
      return { ...run, jump: view.tick === mind.crossing.jumpAt };
    }
  }
  if (distance > stopAt) return run;
  if (!encounter.hasStopped) {
    encounter.hasStopped = true;
    encounter.readyAt = view.tick + skillOf(mind).reactionTicks;
  }
  return IDLE_INPUT;
}

function faceChaser(mind: BotMind, view: BotView): PlayerInput | null {
  const { chaser, self } = view;
  if (chaser === null || chaser.mode === 'asleep' || chaser.mode === 'returning') {
    mind.alarmedAt = null;
    return null;
  }
  if (mind.alarmedAt === null) {
    mind.alarmedAt = view.tick;
    mind.startledUntil = view.tick + Math.round(skillOf(mind).reactionTicks * (0.5 + nextRandom(mind)));
  }
  if (view.tick < mind.startledUntil) return IDLE_INPUT;
  if (!self.armed) return null;
  return { ...towards(view, chaser.x, chaser.z), act: isInAim(self, chaser) && view.tick % 2 === 0 };
}

export function decide(mind: BotMind, view: BotView): PlayerInput {
  if (view.self.mode !== 'running' || view.cell < 0) {
    if (view.self.mode === 'reeled' && mind.path.length > 0 && mind.alarmedAt !== null) {
      mind.repelled += 1;
      mind.caughtAt.push(mind.cell);
    }
    mind.crossing = null;
    mind.encounter = null;
    mind.path = [];
    return IDLE_INPUT;
  }
  if (view.cell !== mind.cell || view.tick % LOOK_TICKS === 0) remember(mind, view);
  updatePath(mind, view);
  const fight = faceChaser(mind, view);
  if (fight) return fight;
  if (view.tick < mind.hesitatesUntil && mind.alarmedAt === null) return IDLE_INPUT;
  const { size, exits } = mind.briefing;
  const [here, next] = mind.path;
  if (next !== undefined) return crossHazard(mind, view, towards(view, centreX(size, next), centreZ(size, next)));
  const exit = exits.find(({ cell }) => cell === here);
  if (!exit) return towards(view, centreX(size, here), centreZ(size, here));
  const outsideX = centreX(size, here) + STEP_X[exit.side] * MAZE.cell;
  const outsideZ = centreZ(size, here) + STEP_Z[exit.side] * MAZE.cell;
  return towards(view, outsideX, outsideZ);
}
