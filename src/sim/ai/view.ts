import { HAZARD_VARIANTS } from '../hazards';
import { cellAt, centreX, centreZ } from '../space';
import { LOOKOUT, MAZE, RULES } from '../tuning';
import type { Side } from '../maze/grid';
import { stepsOf } from '../maze/placeSlides';
import type { Slide } from '../slides';
import { seeTricks, type SeenTricks } from './tricks';
import type { ChaserKind, ChaserMode, Drop, Exit, Hazard, Level, MatchState, PlayerState, Stream } from '../types';

const SEEN_THROUGH_INK = 0.45;

export interface SeenCell {
  cell: number;
  passages: number;
  hazard: Hazard | null;
  hasWeapon: boolean;
  calmUntil: number;
  drops: Drop[];
  stream: Stream | null;
}

export interface SeenMover {
  hazard: number;
  x: number;
  z: number;
  facingX: number;
  facingZ: number;
}

export interface HeardAdvice {
  cell: number;
  points: Side;
}

export interface SeenChaser {
  x: number;
  z: number;
  mode: ChaserMode;
}

export interface SeenShadow {
  x: number;
  z: number;
}

export interface BotView {
  tick: number;
  cell: number;
  self: Pick<
    PlayerState,
    'x' | 'z' | 'vx' | 'vz' | 'facingX' | 'facingZ' | 'mode' | 'shieldTicks' | 'airTicks' | 'armed' | 'place' | 'heldBy' | 'bittenTicks' | 'shouts' | 'stainTicks' | 'fall' | 'slide' | 'item' | 'effects' | 'guardTicks'
  >;
  greetedCells: number[];
  movers: SeenMover[];
  advice: HeardAdvice | null;
  look: () => SeenCell[];
  chaser: SeenChaser | null;
  shadow: SeenShadow | null;
  ride: Slide | null;
  tricks: SeenTricks | null;
}

export interface Briefing {
  size: number;
  exits: Pick<Exit, 'cell' | 'side' | 'kind'>[];
  zone: number[];
  chaser: ChaserKind;
}

export function briefingOf(level: Level): Briefing {
  return {
    size: level.size,
    exits: level.exits.map(({ cell, side, kind }) => ({ cell, side, kind })),
    zone: [...level.territory.cells],
    chaser: level.chaser,
  };
}

export function visionRadiusOf(level: Level, player: PlayerState): number {
  const radius = player.lookoutTicks > 0 ? LOOKOUT.viewCells * MAZE.cell : RULES[level.difficulty].visionRadius;
  return player.effects.inked > 0 ? radius * SEEN_THROUGH_INK : radius;
}

export function isInSight(level: Level, player: PlayerState, x: number, z: number): boolean {
  const radius = visionRadiusOf(level, player);
  const gapX = x - player.x;
  const gapZ = z - player.z;
  return gapX * gapX + gapZ * gapZ <= radius * radius;
}

function cellsInSight(level: Level, player: PlayerState): number[] {
  const reach = Math.ceil(visionRadiusOf(level, player) / MAZE.cell);
  const cells: number[] = [];
  for (let row = -reach; row <= reach; row++) {
    for (let column = -reach; column <= reach; column++) {
      const cell = cellAt(level.size, player.x + column * MAZE.cell, player.z + row * MAZE.cell);
      if (cell >= 0 && isInSight(level, player, centreX(level.size, cell), centreZ(level.size, cell))) cells.push(cell);
    }
  }
  return cells;
}

function hazardOn(level: Level, state: MatchState, cell: number): Pick<SeenCell, 'hazard' | 'calmUntil'> {
  const index = level.hazardsNear[cell].find((hazard) => level.hazards[hazard].cell === cell);
  if (index === undefined) return { hazard: null, calmUntil: 0 };
  const hazard = level.hazards[index];
  const { delay, calmUntil } = state.hazardClocks[index];
  return { hazard: delay === 0 ? hazard : { ...hazard, offset: hazard.offset - delay }, calmUntil };
}

export function oneWaysFrom({ drops, slides }: Level, cell: number): Drop[] {
  return [...drops, ...slides.flatMap(stepsOf)].filter(({ from }) => from === cell);
}

function heardBy(level: Level, { adviceHeard }: PlayerState): HeardAdvice | null {
  if (adviceHeard === null) return null;
  const { helper, points } = level.advice[adviceHeard];
  return { cell: level.helpers[helper].cell, points };
}

function shadowSeenBy(level: Level, state: MatchState, index: number): SeenShadow | null {
  const { phase, x, z } = state.gulls[index];
  const isStill = phase === 'fixed' || phase === 'falling';
  return isStill && isInSight(level, state.players[index], x, z) ? { x, z } : null;
}

export function observe(level: Level, state: MatchState, index: number): BotView {
  const player = state.players[index];
  const { x, z, vx, vz, facingX, facingZ, mode, shieldTicks, airTicks, armed, place, heldBy, bittenTicks, shouts, stainTicks, fall, slide, item, effects, guardTicks } = player;
  const { chaser } = state;
  return {
    tick: state.tick,
    cell: cellAt(level.size, x, z),
    self: { x, z, vx, vz, facingX, facingZ, mode, shieldTicks, airTicks, armed, place, heldBy, bittenTicks, shouts, stainTicks, fall, slide, item, effects, guardTicks },
    greetedCells: player.greeted.map((hazard) => level.hazards[hazard].cell),
    movers: state.movers.filter(
      ({ hazard, isActive, x: moverX, z: moverZ }) =>
        isActive &&
        HAZARD_VARIANTS[level.hazards[hazard].variant].roams !== undefined &&
        isInSight(level, player, moverX, moverZ),
    ),
    advice: heardBy(level, player),
    look: () =>
      cellsInSight(level, player).map((cell) => ({
        cell,
        passages: level.passages[cell],
        ...hazardOn(level, state, cell),
        drops: oneWaysFrom(level, cell),
        stream: level.streams.find((stream) => stream.cell === cell) ?? null,
        hasWeapon: level.weapons.some((weapon, order) => weapon === cell && state.weapons[order].readyAt <= state.tick),
      })),
    chaser:
      chaser.mode !== 'defeated' && isInSight(level, player, chaser.x, chaser.z)
        ? { x: chaser.x, z: chaser.z, mode: chaser.mode }
        : null,
    shadow: shadowSeenBy(level, state, index),
    ride: slide && (level.slides[slide.slide] ?? null),
    tricks: seeTricks(level, state, index),
  };
}
