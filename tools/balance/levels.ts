import { HAZARD_VARIANTS, mechanicOf } from '../../src/sim/hazards';
import { distancesFrom } from '../../src/sim/maze/distances';
import { CELLS_SAVED, FEWEST_OWN, LONG_ROUTE_CELLS } from '../../src/sim/maze/exits';
import { LOOKOUT_COUNT } from '../../src/sim/maze/generate';
import { centreCell, corridorAxis, isJunction, isPlaza } from '../../src/sim/maze/grid';
import { FEWEST_HAZARDS, MOST_SPREAD, spreadOf } from '../../src/sim/maze/placeHazards';
import { canEscapeFrom, cellsTrappedBehind, WEAPON_COUNT } from '../../src/sim/maze/territory';
import { MAZE } from '../../src/sim/tuning';
import type { Difficulty, Level } from '../../src/sim/types';

const FIRST_FREE_CELLS = 3;

function isWithin(value: number, [fewest, most]: readonly [number, number]): boolean {
  return value >= fewest && value <= most;
}

function routeProblems(level: Level): string[] {
  const problems: string[] = [];
  const fromCentre = distancesFrom(level, [centreCell(level.size)]).steps;
  const long = level.exits.find(({ kind }) => kind === 'long')!;
  const longest = long.path.length - 1;
  if (new Set(level.exits.map(({ side }) => side)).size !== 4) problems.push('exits share a side');
  const kinds = level.exits.map(({ kind }) => kind).sort();
  if (kinds.join() !== 'long,middle,middle,short') problems.push(`exits are ${kinds.join()}`);
  if (!isWithin(longest, LONG_ROUTE_CELLS[level.difficulty])) problems.push(`long route of ${longest} cells`);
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

function hazardProblems(level: Level): string[] {
  const problems: string[] = [];
  const zone = new Set(level.territory.cells);
  level.hazards.forEach(({ cell, axis, variant }, index) => {
    const step = axis === 'x' ? 1 : level.size;
    const around = [cell - step, cell, cell + step];
    if (around.some((beside) => corridorAxis(level, beside) !== axis)) problems.push(`${variant} beside a corner or junction`);
    if (around.some((beside) => isJunction(level, beside))) problems.push(`${variant} on a junction`);
    if (zone.has(cell)) problems.push(`${variant} inside the territory`);
    if (!HAZARD_VARIANTS[variant].difficulties.includes(level.difficulty)) problems.push(`${variant} is not for ${level.difficulty}`);
    if (level.exits.some(({ path }) => path.indexOf(cell) >= 0 && path.indexOf(cell) <= FIRST_FREE_CELLS + 1)) {
      problems.push(`${variant} too close to the centre`);
    }
    for (const other of level.hazards.slice(index + 1)) {
      const route = level.exits.find(({ path }) => path.includes(cell) && path.includes(other.cell));
      if (!route) continue;
      const cells = Math.abs(route.path.indexOf(cell) - route.path.indexOf(other.cell));
      const free = cells * MAZE.cell - mechanicOf(variant).reach - mechanicOf(other.variant).reach;
      if (cells < 2 || free < MAZE.cell / 2) problems.push(`${variant} and ${other.variant} leave no safe cell`);
    }
  });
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
  const taken = new Set([...level.hazards.map(({ cell }) => cell), ...weapons, ...zone]);
  if (lookouts.some((cell) => taken.has(cell) || isPlaza(level.size, cell))) problems.push('a lookout on something else');
  return problems;
}

export function problemsOf(level: Level): string[] {
  const { steps } = distancesFrom(level, [centreCell(level.size)]);
  const isConnected = steps.every((step) => step >= 0);
  return [
    ...(isConnected ? [] : ['cells out of reach']),
    ...routeProblems(level),
    ...hazardProblems(level),
    ...territoryProblems(level),
  ];
}

export function cheapestSide(level: Level, skill: Difficulty): number {
  return level.exits.reduce((best, exit) => (exit.costs[skill] < best.costs[skill] ? exit : best)).side;
}
