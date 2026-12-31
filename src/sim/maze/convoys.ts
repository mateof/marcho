import { KIND_VARIANTS } from '../cast';
import { HAZARD_VARIANTS, sideCellsOf } from '../hazards';
import { trackTicks } from '../movers';
import { nextRandom, type RandomSource } from '../random';
import type { Hazard, HazardKind, NeighbourKind, Territory } from '../types';
import { distancesFrom, pathTo } from './distances';
import { type Route, shuffled } from './exits';
import { centreCell, type Grid, isJunction, isPlaza, neighbour, openSides, SIDES } from './grid';

export const MOST_CELLS_TO_SHELTER = 2;
const FIRST_PASS = { earliest: 900, latest: 1200 };
const FEWEST_ON_ROUTE = 0.5;
const FROM_CENTRE = 4;

export function hasShelter(grid: Grid, track: readonly number[]): boolean {
  const onTrack = new Set(track);
  const shelters = track.map((cell) => openSides(grid, cell).some((side) => !onTrack.has(neighbour(grid.size, cell, side))));
  return track.every((_, step) =>
    shelters.slice(Math.max(0, step - MOST_CELLS_TO_SHELTER), step + MOST_CELLS_TO_SHELTER + 1).includes(true),
  );
}

export function cellsUnder(grid: Grid, { cell, axis, variant }: Hazard): number[] {
  const cells = [cell];
  for (const side of SIDES) {
    if ((side % 2 === 0) !== (axis === 'x')) continue;
    let beside = cell;
    for (let step = 0; step < sideCellsOf(variant); step++) cells.push((beside = neighbour(grid.size, beside, side)));
  }
  return cells;
}

function findTrack(
  grid: Grid,
  routes: readonly Route[],
  [fewest, most]: readonly [number, number],
  isFree: (cell: number) => boolean,
  random: RandomSource,
): number[] | null {
  const walked = new Set(routes.flatMap(({ path }) => path));
  const starts = Array.from(grid.open, (_, cell) => cell).filter((cell) => isFree(cell) && isJunction(grid, cell));
  let best: number[] | null = null;
  let mostWalked = 0;
  for (const start of shuffled(starts, random)) {
    const search = distancesFrom(grid, [start], isFree);
    for (let end = 0; end < search.steps.length; end++) {
      const cells = search.steps[end] + 1;
      if (cells < fewest || cells > most) continue;
      const track = pathTo(search, end);
      const shared = track.filter((cell) => walked.has(cell)).length / cells;
      if (shared <= mostWalked || !hasShelter(grid, track)) continue;
      best = track;
      mostWalked = shared;
      if (shared >= FEWEST_ON_ROUTE) return best;
    }
  }
  return best;
}

export function placeConvoys(
  grid: Grid,
  routes: readonly Route[],
  territory: Territory,
  hazards: readonly Hazard[],
  cast: readonly NeighbourKind[],
  random: RandomSource,
): Hazard[] | null {
  const fromCentre = distancesFrom(grid, [centreCell(grid.size)]).steps;
  const taken = new Set(territory.cells);
  const crowded = new Set(hazards.flatMap((hazard) => cellsUnder(grid, hazard)));
  const convoys: Hazard[] = [];
  const kinds = (Object.keys(KIND_VARIANTS) as HazardKind[]).filter((kind) => cast.includes(kind));
  for (const kind of kinds) {
    const [variant] = KIND_VARIANTS[kind];
    const { roams, period } = HAZARD_VARIANTS[variant];
    if (!roams) continue;
    const isFree = (cell: number): boolean =>
      !taken.has(cell) &&
      !isPlaza(grid.size, cell) &&
      fromCentre[cell] >= FROM_CENTRE &&
      (kind !== 'peliqueiro' || !crowded.has(cell));
    const track = findTrack(grid, routes, [roams.fewestCells, roams.mostCells], isFree, random);
    if (!track) return null;
    if (nextRandom(random) < 0.5) track.reverse();
    track.forEach((cell) => taken.add(cell));
    const latest = Math.min(FIRST_PASS.latest, period - Math.ceil(trackTicks(track, roams)));
    const wait = FIRST_PASS.earliest + Math.floor(nextRandom(random) * (latest - FIRST_PASS.earliest));
    const [cell, next] = track;
    const axis = Math.abs(next - cell) === 1 ? 'x' : 'z';
    convoys.push({ cell, axis, variant, offset: period - wait, kind, look: 0, track });
  }
  return convoys;
}
