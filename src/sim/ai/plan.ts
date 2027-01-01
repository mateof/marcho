import { cheapestFrom } from '../maze/cheapest';
import { pathTo } from '../maze/distances';
import { opposite, type Side } from '../maze/grid';
import { TICKS_PER_CELL } from '../maze/routeCost';
import { centreX, centreZ } from '../space';
import { CHASER, CHASER_COSTS, PLAYER } from '../tuning';
import { type BotMind, isRemembered } from './mind';
import type { SeenChaser } from './view';

const UNKNOWN_STEP = 1.5;
const FETCH_CELLS = 4;
const DANGER_COST = 1200;
const GROWING_FEAR = 500;
const CAUGHT_COST = 800;
const REFUSED_COST = 5000;
const COMMITMENT = 500;

function isKnownWall(mind: BotMind, from: number, side: Side, to: number): boolean {
  const { passages } = mind;
  if (isRemembered(mind, from)) return ((passages[from] >> side) & 1) === 0;
  if (!isRemembered(mind, to)) return false;
  return ((passages[to] >> opposite(side)) & 1) === 0 || mind.drops.some((drop) => drop.from === to && drop.to === from);
}

function isFancied({ fancied, passages, drops }: BotMind, from: number, side: Side, to: number): boolean {
  return fancied.includes(to) && passages[from] >= 0 && ((passages[from] >> side) & 1) === 1 && drops.some((drop) => drop.from === from && drop.to === to);
}

function ticksUntilCaught(mind: BotMind, chaser: SeenChaser, cell: number): number {
  const { size } = mind.briefing;
  const gap = Math.abs(centreX(size, cell) - chaser.x) + Math.abs(centreZ(size, cell) - chaser.z);
  return (chaser.mode === 'warning' ? CHASER.warnTicks / 2 : 0) + gap / PLAYER.speed;
}

export function planPath(mind: BotMind, chaser: SeenChaser | null, isArmed: boolean): number[] {
  const { size, exits, zone } = mind.briefing;
  const { refusedStep, advised } = mind;
  const fear = CHASER_COSTS[mind.briefing.chaser][mind.skill] + mind.repelled * GROWING_FEAR;
  const threat = isArmed || chaser?.mode === 'returning' ? null : chaser;
  const search = cheapestFrom(size, mind.cell, (from, side, to, soFar) => {
    if (isKnownWall(mind, from, side, to)) return Infinity;
    const isRefused = refusedStep?.from === from && refusedStep.to === to;
    const isAdvisedAgainst = advised !== null && advised.cell === from && advised.points !== side;
    if (isFancied(mind, from, side, to)) return 0;
    const isKnown = isRemembered(mind, from) || isRemembered(mind, to);
    const cost = TICKS_PER_CELL * (isKnown ? 1 : UNKNOWN_STEP) + mind.hazardCosts[to] + (isRefused || isAdvisedAgainst ? REFUSED_COST : 0);
    if (isArmed || !zone.includes(to)) return cost;
    const isCaught = threat !== null && ticksUntilCaught(mind, threat, to) < soFar + TICKS_PER_CELL;
    const timesCaught = mind.caughtAt.filter((cell) => cell === to).length;
    return cost + timesCaught * CAUGHT_COST + (zone.includes(from) ? 0 : fear) + (isCaught ? DANGER_COST / (1 + mind.repelled) : 0);
  });
  const commitment = COMMITMENT * (1 + mind.changesOfMind);
  let goal = -1;
  let lowest = Infinity;
  exits.forEach(({ cell }, index) => {
    const total = search.cost[cell] + mind.exitBias[index] - (cell === mind.goal ? commitment : 0);
    if (total >= lowest) return;
    lowest = total;
    goal = cell;
  });
  if (goal < 0) return [];
  const path = pathTo(search, goal);
  const isCrossing = zone.includes(mind.cell) && (chaser !== null || mind.repelled === 0);
  if (isArmed || isCrossing || !path.some((cell) => zone.includes(cell))) return path;
  const reach = FETCH_CELLS * TICKS_PER_CELL * (1 + mind.repelled * 3);
  const nearby = mind.weapons.filter((cell) => search.cost[cell] < reach);
  if (nearby.length === 0) return path;
  return pathTo(
    search,
    nearby.reduce((best, cell) => (search.cost[cell] < search.cost[best] ? cell : best)),
  );
}
