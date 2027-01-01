import { EAST } from '../../src/sim/maze/grid';
import { openSlides } from '../../src/sim/maze/placeSlides';
import type { Bump, SlideKind } from '../../src/sim/slides';
import { type Arena, arenaWith, EDGE } from './arena';

const INSIDE = 4;

export function arenaWithSlide(kind: SlideKind, bumps: Bump[] = []): Arena & { mouth: number; foot: number; last: number } {
  const arena = arenaWith(null);
  const { level } = arena;
  const path = level.exits[0].path.slice(EDGE - 2, EDGE + INSIDE);
  for (const cell of path.slice(1, -1)) level.open[cell] = 0;
  level.open[path[0]] &= ~(1 << EAST);
  level.open[path[path.length - 1]] &= ~(1 << 2);
  level.slides.push({ kind, path, bumps });
  level.passages.set(openSlides(level, level.slides).open);
  level.passages[level.exits[0].cell] |= 1 << EAST;
  return { ...arena, mouth: path[0], foot: path[path.length - 1], last: path.length - 1 };
}
