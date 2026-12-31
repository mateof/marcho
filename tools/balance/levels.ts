import { castFor } from '../../src/sim/cast';
import { HAZARD_VARIANTS, mechanicOf, sideCellsOf } from '../../src/sim/hazards';
import { rulesOf } from '../../src/sim/maps';
import { isSolid } from '../../src/sim/maze/blocks';
import { hasShelter } from '../../src/sim/maze/convoys';
import { distancesFrom } from '../../src/sim/maze/distances';
import { CELLS_SAVED, FEWEST_OWN } from '../../src/sim/maze/exits';
import { LOOKOUT_COUNT } from '../../src/sim/maze/generate';
import { centreCell, corridorAxis, isJunction, isOpen, isPlaza, sideBetween } from '../../src/sim/maze/grid';
import { bestSideAt } from '../../src/sim/maze/helpers';
import { CELLS_FROM_THE_DOGS, CONTRARY_CELLS, FEWEST_HAZARDS, MOST_SPREAD, spreadOf } from '../../src/sim/maze/placeHazards';
import type { MazeRules } from '../../src/sim/maze/rules';
import { canEscapeFrom, cellsTrappedBehind, WEAPON_COUNT } from '../../src/sim/maze/territory';
import { MAZE, PLAYER } from '../../src/sim/tuning';
import type { Difficulty, Hazard, Level, NeighbourKind } from '../../src/sim/types';

const FIRST_FREE_CELLS = 3;
const MOST_KINDS = 8;

function isWithin(value: number, [fewest, most]: readonly [number, number]): boolean {
  return value >= fewest && value <= most;
}

function routeProblems(level: Level, { longRoute }: MazeRules): string[] {
  const problems: string[] = [];
  const fromCentre = distancesFrom(level, [centreCell(level.size)]).steps;
  const long = level.exits.find(({ kind }) => kind === 'long')!;
  const longest = long.path.length - 1;
  if (new Set(level.exits.map(({ side }) => side)).size !== 4) problems.push('exits share a side');
  const kinds = level.exits.map(({ kind }) => kind).sort();
  if (kinds.join() !== 'long,middle,middle,short') problems.push(`exits are ${kinds.join()}`);
  if (!isWithin(longest, longRoute[level.difficulty])) problems.push(`long route of ${longest} cells`);
  for (const exit of level.exits) {
    const steps = exit.path.length - 1;
    if (fromCentre[exit.cell] !== steps) problems.push(`${exit.kind} route is not the shortest way`);
    if (exit.kind !== 'long' && !isWithin(longest - steps, CELLS_SAVED[exit.kind])) {
      problems.push(`${exit.kind} route of ${steps} cells beside a long one of ${longest}`);
    }
    if (exit.hazards.length < FEWEST_HAZARDS[exit.kind]) problems.push(`${exit.kind} route with ${exit.hazards.length} hazards`);
    const others = new Set(level.exits.filter((other) => other !== exit).flatMap(({ path }) => path));
    const own = exit.path.filter((cell) => !others.has(cell)).length / exit.path.length;
    if (own < FEWEST_OWN) problems.push(`${exit.kind} route shares too many cells`);
  }
  const spread = spreadOf(level.exits.map(({ costs }) => costs.normal));
  if (spread > MOST_SPREAD) problems.push(`routes differ by ${(spread * 100).toFixed(1)} %`);
  return problems;
}

function corridorRuns(level: Level, from: number, to: number, step: number): boolean {
  const way = to > from ? step : -step;
  for (let cell = from; cell !== to; cell += way) if (corridorAxis(level, cell) !== corridorAxis(level, from)) return false;
  return true;
}

function hazardProblems(level: Level): string[] {
  const problems: string[] = [];
  const zone = new Set(level.territory.cells);
  const standing = level.hazards.filter(({ track }) => track.length === 0);
  const fromZone = distancesFrom(level, level.territory.cells).steps;
  standing.forEach(({ cell, axis, variant }, index) => {
    const step = axis === 'x' ? 1 : level.size;
    const around = [cell - step, cell, cell + step];
    if (around.some((beside) => corridorAxis(level, beside) !== axis)) problems.push(`${variant} beside a corner or junction`);
    if (around.some((beside) => isJunction(level, beside))) problems.push(`${variant} on a junction`);
    if (zone.has(cell)) problems.push(`${variant} inside the territory`);
    if (level.chaser === 'cans' && fromZone[cell] < CELLS_FROM_THE_DOGS) problems.push(`${variant} beside the ground of the dogs`);
    if (!HAZARD_VARIANTS[variant].difficulties.includes(level.difficulty)) problems.push(`${variant} is not for ${level.difficulty}`);
    if (level.exits.some(({ path }) => path.indexOf(cell) >= 0 && path.indexOf(cell) <= FIRST_FREE_CELLS + 1)) {
      problems.push(`${variant} too close to the centre`);
    }
    if (mechanicOf(variant).flings) {
      const landsOn = standing.find((other) => {
        const isInLine = other.axis === axis && other !== standing[index];
        const cells = axis === 'x' ? other.cell - cell : (other.cell - cell) / level.size;
        const isBeside = isInLine && Number.isInteger(cells) && corridorRuns(level, cell, other.cell, step);
        return isBeside && (Math.abs(cells) - 1) * MAZE.cell < mechanicOf(other.variant).reach + PLAYER.radius;
      });
      if (landsOn) problems.push(`${variant} throws people onto ${landsOn.variant}`);
    }
    for (const other of standing.slice(index + 1)) {
      const route = level.exits.find(({ path }) => path.includes(cell) && path.includes(other.cell));
      if (!route) continue;
      const cells = Math.abs(route.path.indexOf(cell) - route.path.indexOf(other.cell));
      const free = cells * MAZE.cell - mechanicOf(variant).reach - mechanicOf(other.variant).reach;
      if (cells < 2 || free < MAZE.cell / 2) problems.push(`${variant} and ${other.variant} leave no safe cell`);
      const [demand, otherDemand] = [mechanicOf(variant).demands, mechanicOf(other.variant).demands];
      if (demand && otherDemand && demand !== otherDemand && cells <= CONTRARY_CELLS) {
        problems.push(`${variant} and ${other.variant} ask for opposite things too close together`);
      }
    }
  });
  return problems;
}

function castProblems(level: Level): string[] {
  const problems: string[] = [];
  const { cast, difficulty, round, map, hazards } = level;
  if (cast.join() !== castFor(difficulty, round, map).join()) problems.push(`cast ${cast.join()}`);
  if (new Set(cast).size !== MOST_KINDS) problems.push(`${new Set(cast).size} kinds in the cast`);
  const present = new Set<NeighbourKind>([level.chaser, ...hazards.map(({ kind }) => kind), ...level.helpers.map(({ kind }) => kind)]);
  const missing = cast.filter((kind) => !present.has(kind));
  if (missing.length > 0) problems.push(`${missing.join()} not in the maze`);
  const strangers = [...present].filter((kind) => !cast.includes(kind));
  if (strangers.length > 0) problems.push(`${strangers.join()} not in the cast`);
  if (hazards.filter(({ variant }) => mechanicOf(variant).isGreeter).length > 1) problems.push('two people to greet');
  return problems;
}

function cellsOf(level: Level, { cell, axis, variant, track }: Hazard): number[] {
  const step = axis === 'x' ? 1 : level.size;
  const side = sideCellsOf(variant);
  return track.length > 0 ? track : Array.from({ length: side * 2 + 1 }, (_, index) => cell + (index - side) * step);
}

function convoyProblems(level: Level): string[] {
  const problems: string[] = [];
  const zone = new Set(level.territory.cells);
  const convoys = level.hazards.filter(({ track }) => track.length > 0);
  const crowded = new Set(level.hazards.flatMap((hazard) => (hazard.track.length > 0 ? [] : cellsOf(level, hazard))));
  for (const { kind, variant, track } of convoys) {
    const { roams } = HAZARD_VARIANTS[variant];
    if (!roams || !isWithin(track.length, [roams.fewestCells, roams.mostCells])) problems.push(`${kind} along ${track.length} cells`);
    const isBroken = track.slice(1).some((cell, step) => !isOpen(level, track[step], sideBetween(level.size, track[step], cell)));
    if (isBroken) problems.push(`${kind} goes through a wall`);
    if (track.some((cell) => zone.has(cell) || isPlaza(level.size, cell))) problems.push(`${kind} enters the territory or the plaza`);
    if (!hasShelter(level, track)) problems.push(`${kind} leaves nowhere to step aside`);
    if (kind === 'peliqueiro' && track.some((cell) => crowded.has(cell))) problems.push('peliqueiro carries people into a hazard');
  }
  const cells = convoys.flatMap(({ track }) => track);
  if (new Set(cells).size !== cells.length) problems.push('two convoys share cells');
  return problems;
}

function helperProblems(level: Level): string[] {
  const problems: string[] = [];
  const { helpers, advice, exits } = level;
  const kindsWith = (cell: number): string =>
    exits.filter(({ path }) => path.includes(cell)).map(({ kind }) => kind).join();
  if (helpers.length !== 2) problems.push(`${helpers.length} helpers`);
  if (!helpers.some(({ cell }) => kindsWith(cell).includes('long'))) problems.push('no help on the long route');
  if (!helpers.some(({ cell }) => kindsWith(cell).includes('middle'))) problems.push('no help on a middle route');
  if (helpers.some(({ cell }) => !isJunction(level, cell))) problems.push('a helper away from the junctions');
  const ends = exits.map(({ cell }) => cell);
  for (const { helper, points, isSure } of advice) {
    if (isSure === (bestSideAt(level, helpers[helper].cell, ends) === points)) {
      problems.push(isSure ? 'quico is sure and right' : 'quico hesitates and is wrong');
    }
  }
  return problems;
}

function territoryProblems(level: Level): string[] {
  const problems: string[] = [];
  const { territory, weapons, lookouts, difficulty } = level;
  const zone = new Set(territory.cells);
  const outside = distancesFrom(level, [centreCell(level.size)], (cell) => !zone.has(cell)).steps;
  const trapped = territory.cells.filter((cell) => cell !== territory.den && !canEscapeFrom(level, territory, difficulty, cell));
  if (trapped.length > 0) problems.push(`no escape from ${trapped.join()}`);
  const cutOff = cellsTrappedBehind(level, territory.den, level.exits.map(({ cell }) => cell));
  if (cutOff.length > 0) problems.push(`${cutOff.length} cells whose only way out is the den`);
  if (weapons.length !== WEAPON_COUNT) problems.push(`${weapons.length} weapons`);
  if (weapons.some((cell) => zone.has(cell) || outside[cell] < 0)) problems.push('a weapon beyond the territory');
  if (new Set(lookouts).size !== LOOKOUT_COUNT) problems.push(`${lookouts.length} lookouts`);
  const taken = new Set([...level.hazards.filter(({ track }) => track.length === 0).map(({ cell }) => cell), ...weapons, ...zone, ...level.helpers.map(({ cell }) => cell)]);
  if (lookouts.some((cell) => taken.has(cell) || isPlaza(level.size, cell))) problems.push('a lookout on something else');
  return problems;
}

function blockProblems(level: Level, { blocks }: MazeRules): string[] {
  const problems: string[] = [];
  const { steps } = distancesFrom(level, [centreCell(level.size)]);
  const solid = Array.from(steps, (_, cell) => cell).filter((cell) => isSolid(level, cell));
  if (steps.some((step, cell) => step < 0 && !isSolid(level, cell))) problems.push('cells out of reach');
  if (!blocks && solid.length > 0) problems.push(`${solid.length} solid cells between thin walls`);
  if (blocks && solid.length === 0) problems.push('no blocks');
  const { exits, hazards, territory, weapons, lookouts, helpers, passages } = level;
  const used = new Set([
    ...exits.flatMap(({ path }) => path),
    ...hazards.flatMap((hazard) => cellsOf(level, hazard)),
    ...territory.cells,
    ...weapons,
    ...lookouts,
    ...helpers.map(({ cell }) => cell),
  ]);
  if (solid.some((cell) => used.has(cell) || isPlaza(level.size, cell))) problems.push('something inside a block');
  if (solid.some((cell) => passages[cell] !== 0)) problems.push('a block with an opening');
  return problems;
}

export function problemsOf(level: Level): string[] {
  const rules = rulesOf(level.map);
  return [
    ...blockProblems(level, rules),
    ...routeProblems(level, rules),
    ...hazardProblems(level),
    ...territoryProblems(level),
    ...castProblems(level),
    ...convoyProblems(level),
    ...helperProblems(level),
  ];
}

export function cheapestSide(level: Level, skill: Difficulty): number {
  return level.exits.reduce((best, exit) => (exit.costs[skill] < best.costs[skill] ? exit : best)).side;
}
