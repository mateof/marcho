import { mechanicOf } from '../hazards';
import { IDLE_INPUT } from '../match';
import { lengthOf } from '../math';
import { isPlaza, neighbour, sideBetween, SIDES, STEP_X, STEP_Z } from '../maze/grid';
import { nextRandom } from '../random';
import { centreX, centreZ } from '../space';
import { GULLS, INPUT_RANGE, MAZE, PLAYER, STREAM } from '../tuning';
import type { Hazard, PlayerInput } from '../types';
import { isCarried, shieldLeft } from '../setbacks';
import { isWithinThrow } from '../weapons';
import { type Approach, bestJump, canRunThrough, isFlungAhead } from './crossing';
import { type BotMind, type Encounter, recallOverview, remember, skillOf } from './mind';
import { brakingShare, paceOfRival } from './pace';
import { planPath } from './plan';
import { RIDE_PLAYS } from './rides';
import { gripOf } from '../tricks/effects';
import { playTricks } from './tricks';
import type { BotView, SeenMover } from './view';

const BRAKING_ROOM = 0.45;
const SLIPPERY_ROOM = 1.5;
const DECIDING_ROOM = 1.2;
const HAZARD_LOOKAHEAD = 2;
const FEWEST_REFUSED = 4;
const MOST_REFUSED = 10;
const MISTAKES_TO_LEARN = 3;
const LATEST_MISTAKE = 5400;
const RECALLS_IT_ALL = 7200;
const REPLAN_TICKS = 12;
const DOUBT_TICKS = 90;
const LOOK_TICKS = 8;
const EARLIEST_HOP = 0.4;
const HOP_DELAY = 0.8;
const DISTRACTED_TICKS = 90;
const TRUST = 0.5;
const DODGING_ROOM = 6;
const SHELTER_DEPTH = 0.75;
const CLOSE_ENOUGH = 0.5;
const SHELTERED_TICKS = 30;
const GLANCE_TICKS = 36;
const GLANCE_PUSH = 8;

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
    item: false,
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

function cellsOfDoubt(mind: BotMind): number {
  return FEWEST_REFUSED + Math.floor(nextRandom(mind) * (MOST_REFUSED - FEWEST_REFUSED));
}

function thinkAtJunction(mind: BotMind, cameFrom: number, tick: number): void {
  if (mind.refusedStep) {
    mind.refusedStep.cellsLeft -= 1;
    if (mind.refusedStep.cellsLeft <= 0) mind.refusedStep = null;
  }
  const [here, next] = mind.path;
  const openCount = [0, 1, 2, 3].filter((side) => (mind.passages[here] >> side) & 1).length;
  if (next === undefined || openCount < 3 || isPlaza(mind.briefing.size, here) || mind.sureOfTheWay) return;
  if (tick > LATEST_MISTAKE) return;
  mind.hesitatesUntil = tick + Math.floor(nextRandom(mind) * skillOf(mind).hesitationTicks);
  const wrongTurn = skillOf(mind).wrongTurn / (1 + mind.mistakenAt.length / MISTAKES_TO_LEARN);
  if (mind.mistakenAt.includes(here) || nextRandom(mind) >= wrongTurn) return;
  mind.refusedStep = { from: here, to: next, cellsLeft: cellsOfDoubt(mind) };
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
  const hasLeftTheZone = hasMoved && zone.includes(cameFrom) && !zone.includes(view.cell);
  if (hasLeftTheZone) {
    if (mind.isThreatened && !view.self.armed) mind.repelled += 1;
    mind.isThreatened = false;
  }
  mind.path = planPath(mind, isAlarmed ? view.chaser : null, view.self.armed);
  commit(mind);
  if (hasMoved && !isAlarmed) thinkAtJunction(mind, cameFrom, view.tick);
}

function lookAround(mind: BotMind, view: BotView): PlayerInput {
  if (view.tick % GLANCE_TICKS !== 0) return IDLE_INPUT;
  const ways = SIDES.filter((side) => (mind.passages[view.cell] >> side) & 1);
  const side = ways[(view.tick / GLANCE_TICKS) % ways.length];
  return { ...IDLE_INPUT, x: STEP_X[side] * GLANCE_PUSH, z: STEP_Z[side] * GLANCE_PUSH };
}

function strollOrRun(mind: BotMind, view: BotView, run: PlayerInput): PlayerInput {
  const isInAHurry = mind.sureOfTheWay || view.tick > LATEST_MISTAKE || mind.alarmedAt !== null || view.self.bittenTicks > 0;
  if (isInAHurry) return run;
  const { stroll } = skillOf(mind);
  return { ...run, x: Math.round(run.x * stroll), z: Math.round(run.z * stroll) };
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

function meet(mind: BotMind, view: BotView, { cell, variant }: Hazard): Encounter {
  const { encounter } = mind;
  if (encounter?.cell === cell && view.tick < encounter.readyAt + DOUBT_TICKS) return encounter;
  const isDistracted = nextRandom(mind) < skillOf(mind).distraction;
  const readsTheSpin = mechanicOf(variant).flings !== undefined && nextRandom(mind) < skillOf(mind).dodges;
  const fresh = { cell, clockError: misjudge(mind), isDistracted, readsTheSpin, readyAt: view.tick, hasStopped: false };
  mind.encounter = fresh;
  return fresh;
}

function isInMud(mind: BotMind, { cell, self }: BotView): boolean {
  const { size } = mind.briefing;
  return [cell, ...SIDES.map((side) => neighbour(size, cell, side))].some((near) => {
    const hazard = near < 0 ? null : mind.hazards[near];
    if (!hazard || !mechanicOf(hazard.variant).drag) return false;
    const [along, across] =
      hazard.axis === 'x'
        ? [self.x - centreX(size, near), self.z - centreZ(size, near)]
        : [self.z - centreZ(size, near), self.x - centreX(size, near)];
    return Math.abs(along) < mechanicOf(hazard.variant).reach && Math.abs(across) < MAZE.corridor / 2;
  });
}

function leapAhead(mind: BotMind, view: BotView): { cell: number; distance: number } | null {
  const { size } = mind.briefing;
  const [here, next] = mind.path;
  for (const cell of [here, next]) {
    const stream = cell === undefined ? null : mind.streams[cell];
    if (stream?.kind !== 'leap' || next === undefined) continue;
    const side = sideBetween(size, here, next);
    if ((STEP_X[side] !== 0) !== (stream.axis === 'x')) continue;
    const distance = (centreX(size, cell) - view.self.x) * STEP_X[side] + (centreZ(size, cell) - view.self.z) * STEP_Z[side];
    if (distance > -STREAM.reach) return { cell, distance };
  }
  return null;
}

function isWipingEyes({ isInked }: BotMind, { self }: BotView): boolean {
  return self.stainTicks > 0 || isInked;
}

function leapStream(mind: BotMind, view: BotView, run: PlayerInput): PlayerInput | null {
  const ahead = leapAhead(mind, view);
  if (ahead === null) {
    mind.leap = null;
    return null;
  }
  const { cell, distance } = ahead;
  if (view.self.airTicks > 0) return run;
  if (mind.leap?.cell !== cell || mind.leap.isSpent) mind.leap = { cell, error: misjudge(mind), isSpent: false };
  const fromTheBank = STREAM.reach + PLAYER.radius;
  const atFullSpeed = PLAYER.speed * paceOfRival(view.self).share * (PLAYER.jumpTicks / 2 + mind.leap.error);
  if (isWipingEyes(mind, view) && distance < Math.max(fromTheBank, atFullSpeed) + BRAKING_ROOM) return IDLE_INPUT;
  const isStarting = lengthOf(view.self.vx, view.self.vz) < PLAYER.speed / 2;
  const takeOff = isStarting ? fromTheBank : atFullSpeed;
  if (distance > takeOff) return distance < takeOff + DECIDING_ROOM ? run : strollOrRun(mind, view, run);
  mind.leap.isSpent = true;
  return { ...run, jump: true };
}

function crossHazard(mind: BotMind, view: BotView, run: PlayerInput): PlayerInput {
  const leap = leapStream(mind, view, run);
  if (leap) return leap;
  if (isInMud(mind, view)) return hop(mind, view, run);
  const ahead = hazardAhead(mind, view);
  if (ahead === null) {
    mind.crossing = null;
    mind.encounter = null;
    return strollOrRun(mind, view, run);
  }
  const { hazard, distance, heading, across } = ahead;
  const mechanic = mechanicOf(hazard.variant);
  if (mechanic.drag) return distance < mechanic.reach + EARLIEST_HOP ? hop(mind, view, run) : run;
  if (mechanic.isGreeter) return greet(mind, view, run, hazard.cell, distance);
  const { cell, variant } = hazard;
  const reach = mechanicOf(variant).reach;
  if (mind.crossing?.cell === cell) return { ...run, jump: view.tick === mind.crossing.jumpAt };
  const pace = paceOfRival(view.self);
  const stopAt = reach + BRAKING_ROOM * brakingShare(pace) * (gripOf(view.self) < 1 ? SLIPPERY_ROOM : 1);
  if (distance > stopAt + DECIDING_ROOM) return strollOrRun(mind, view, run);
  if (distance < reach && !mechanic.isAlwaysThere) return run;
  if (shieldLeft(view.self) * PLAYER.speed > distance + reach + MAZE.cell / 4) return run;
  const encounter = meet(mind, view, hazard);
  if (encounter.isDistracted) {
    mind.crossing = { cell, jumpAt: null };
    return run;
  }
  if (view.tick >= encounter.readyAt && !isWipingEyes(mind, view)) {
    const speed = Math.max(0, (hazard.axis === 'x' ? view.self.vx : view.self.vz) * heading);
    const calmUntil = mind.calmUntil[cell];
    const approach: Approach = { hazard, tick: view.tick, distance, speed, pace, heading, across, calmUntil };
    const { clockError, readsTheSpin } = encounter;
    const getsAPush = readsTheSpin && isFlungAhead(approach, clockError);
    if (getsAPush || canRunThrough(approach, clockError, skillOf(mind).caution)) {
      mind.crossing = { cell, jumpAt: null };
      return run;
    }
    const jumpAfter = bestJump(approach, clockError, skillOf(mind).caution);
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
  return distance < reach ? { ...run, x: -run.x, z: -run.z } : IDLE_INPUT;
}

function hop(mind: BotMind, view: BotView, run: PlayerInput): PlayerInput {
  if (view.self.airTicks > 0) {
    mind.hopAt = null;
    return run;
  }
  if (mind.hopAt === null) mind.hopAt = view.tick + Math.floor(nextRandom(mind) * skillOf(mind).timingError * HOP_DELAY);
  return { ...run, jump: view.tick >= mind.hopAt && view.tick % 2 === 0 };
}

function greet(mind: BotMind, view: BotView, run: PlayerInput, cell: number, distance: number): PlayerInput {
  if (view.greetedCells.includes(cell) || distance > mechanicOf('greeting').reach) {
    mind.greetAt = null;
    return run;
  }
  if (mind.greetAt === null) {
    const isDistracted = nextRandom(mind) < skillOf(mind).distraction;
    mind.greetAt = view.tick + skillOf(mind).reactionTicks + (isDistracted ? DISTRACTED_TICKS : 0);
  }
  return { ...run, act: view.tick >= mind.greetAt && view.tick % 2 === 0 };
}

function shoutsNow(mind: BotMind, view: BotView): boolean {
  if (mind.shoutAt === null) mind.shoutAt = view.tick + skillOf(mind).reactionTicks;
  if (view.tick < mind.shoutAt) return false;
  mind.shoutAt = null;
  return true;
}

function listen(mind: BotMind, view: BotView): void {
  const { advice } = view;
  if (mind.advised !== null && view.cell !== mind.cell) {
    mind.advised.cellsLeft -= 1;
    if (mind.advised.cellsLeft <= 0) mind.advised = null;
  }
  if (advice === null || mind.heardAt.includes(advice.cell)) return;
  mind.heardAt.push(advice.cell);
  if (mind.sureOfTheWay || nextRandom(mind) >= TRUST) return;
  mind.advised = { ...advice, cellsLeft: cellsOfDoubt(mind) };
  mind.path = [];
}

function steerFree(mind: BotMind, view: BotView): PlayerInput {
  const { size } = mind.briefing;
  mind.path = [];
  const side = SIDES.find(
    (candidate) =>
      Math.abs(STEP_X[candidate]) !== Math.abs(Math.round(view.self.facingX)) &&
      ((mind.passages[view.cell] >> candidate) & 1) === 1,
  );
  if (side === undefined || neighbour(size, view.cell, side) < 0) return IDLE_INPUT;
  return { x: STEP_X[side] * INPUT_RANGE, z: STEP_Z[side] * INPUT_RANGE, jump: false, act: false, item: false };
}

function isStillComing({ self }: BotView, { x, z, facingX, facingZ }: SeenMover, widest: number): boolean {
  const gapX = self.x - x;
  const gapZ = self.z - z;
  const ahead = gapX * facingX + gapZ * facingZ;
  const aside = Math.abs(gapX * facingZ) + Math.abs(gapZ * facingX);
  return ahead > 0 && ahead < DODGING_ROOM && aside < widest;
}

function waitAt(view: BotView, { x, z }: { x: number; z: number }): PlayerInput {
  const isThere = lengthOf(x - view.self.x, z - view.self.z) < CLOSE_ENOUGH;
  return isThere ? IDLE_INPUT : towards(view, x, z);
}

function takeShelter(mind: BotMind, view: BotView): PlayerInput | null {
  const { size } = mind.briefing;
  const { shelter } = mind;
  const isDecided = view.movers.some(
    (mover) =>
      mover.hazard === shelter?.hazard &&
      mover.facingX === shelter.facingX &&
      mover.facingZ === shelter.facingZ &&
      isStillComing(view, mover, MAZE.cell),
  );
  if (isDecided) {
    shelter!.leavesAt = view.tick + SHELTERED_TICKS;
    return shelter!.spot && waitAt(view, shelter!.spot);
  }
  const threat = view.movers.find((mover) => isStillComing(view, mover, MAZE.corridor / 2));
  if (!threat && shelter?.spot && view.tick < shelter.leavesAt) return waitAt(view, shelter.spot);
  mind.shelter = null;
  if (!threat) return null;
  const side = SIDES.find(
    (candidate) =>
      Math.abs(STEP_X[candidate]) !== Math.abs(threat.facingX) && ((mind.passages[view.cell] >> candidate) & 1) === 1,
  );
  if (side === undefined || neighbour(size, view.cell, side) < 0) return null;
  const { hazard, facingX, facingZ } = threat;
  const x = centreX(size, view.cell) + STEP_X[side] * MAZE.cell * SHELTER_DEPTH;
  const z = centreZ(size, view.cell) + STEP_Z[side] * MAZE.cell * SHELTER_DEPTH;
  const spot = nextRandom(mind) < skillOf(mind).dodges ? { x, z } : null;
  mind.shelter = { hazard, facingX, facingZ, spot, leavesAt: view.tick + SHELTERED_TICKS };
  return spot && waitAt(view, spot);
}

function dodgeGull(mind: BotMind, view: BotView): PlayerInput | null {
  const { shadow, self } = view;
  if (shadow === null) {
    mind.dodge = null;
    return null;
  }
  const { reactionTicks, dodges } = skillOf(mind);
  mind.dodge ??= { startsAt: view.tick + reactionTicks, isTried: nextRandom(mind) < dodges };
  if (!mind.dodge.isTried || view.tick < mind.dodge.startsAt) return null;
  const gapX = self.x - shadow.x;
  const gapZ = self.z - shadow.z;
  if (lengthOf(gapX, gapZ) > GULLS.radius + BRAKING_ROOM) return IDLE_INPUT;
  const isRightAbove = gapX === 0 && gapZ === 0;
  return isRightAbove ? towards(view, self.x - self.facingX, self.z - self.facingZ) : towards(view, self.x + gapX, self.z + gapZ);
}

function faceChaser(mind: BotMind, view: BotView): PlayerInput | null {
  const { chaser, self } = view;
  if (chaser === null || chaser.mode === 'asleep' || chaser.mode === 'returning') {
    mind.alarmedAt = null;
    return null;
  }
  if (mind.alarmedAt === null) {
    mind.alarmedAt = view.tick;
    mind.isThreatened = true;
    mind.startledUntil = view.tick + Math.round(skillOf(mind).reactionTicks * (0.5 + nextRandom(mind)));
  }
  if (view.tick < mind.startledUntil) return IDLE_INPUT;
  if (!self.armed) return null;
  const act = isWithinThrow(self, chaser) && view.tick % 2 === 0;
  if (act) mind.isThreatened = false;
  return { ...towards(view, chaser.x, chaser.z), act };
}

export function decide(mind: BotMind, view: BotView): PlayerInput {
  mind.isInked = view.self.effects.inked > 0;
  if (isCarried(view.self)) return view.self.slide === null ? IDLE_INPUT : RIDE_PLAYS.slide(mind, view);
  return playTricks(mind, view, makeForTheExit(mind, view));
}

function makeForTheExit(mind: BotMind, view: BotView): PlayerInput {
  if (view.self.heldBy !== null && view.self.mode === 'running') return steerFree(mind, view);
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
  if (view.tick >= RECALLS_IT_ALL) recallOverview(mind);
  listen(mind, view);
  updatePath(mind, view);
  if (view.self.bittenTicks > 0) return { ...headFor(mind, view), act: shoutsNow(mind, view) };
  const shelter = takeShelter(mind, view);
  if (shelter) return shelter;
  const fight = faceChaser(mind, view);
  if (fight) return fight;
  const dodge = dodgeGull(mind, view);
  if (dodge) return dodge;
  if (view.tick < mind.hesitatesUntil && mind.alarmedAt === null) return lookAround(mind, view);
  return headFor(mind, view);
}

function headFor(mind: BotMind, view: BotView): PlayerInput {
  const { size, exits } = mind.briefing;
  const [here, next] = mind.path;
  if (here === undefined) return IDLE_INPUT;
  if (next !== undefined) return crossHazard(mind, view, towards(view, centreX(size, next), centreZ(size, next)));
  const exit = exits.find(({ cell }) => cell === here);
  if (!exit) return towards(view, centreX(size, here), centreZ(size, here));
  const outsideX = centreX(size, here) + STEP_X[exit.side] * MAZE.cell;
  const outsideZ = centreZ(size, here) + STEP_Z[exit.side] * MAZE.cell;
  return towards(view, outsideX, outsideZ);
}
