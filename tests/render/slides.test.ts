import { type InstancedMesh, Mesh } from 'three';
import { expect, it, vi } from 'vitest';
import { Vision } from '../../src/render/core/Vision';
import { createToyMaterial } from '../../src/render/core/toyMaterial';
import { Particles } from '../../src/render/effects/Particles';
import { groundOf } from '../../src/render/maze/ground';
import { Slides } from '../../src/render/maze/Slides';
import { generateLevel } from '../../src/sim/maze/generate';
import { placeOnSlide, seatOn, sideOfSlide } from '../../src/sim/slides';
import { STEP_X, STEP_Z } from '../../src/sim/maze/grid';
import { centreX, centreZ } from '../../src/sim/space';
import { MAZE, RELIEF } from '../../src/sim/tuning';
import { DIFFICULTIES, type Level, type MatchState } from '../../src/sim/types';
import { startAt } from '../support/arena';

const RACE_BUDGET = 4000;
const LANES = [-1, 0, 1];

function stage(level: Level = generateLevel('normal', 5, 0, 'redes')): { level: Level; slides: Slides; state: MatchState; puffs: ReturnType<typeof vi.spyOn>; play: (seconds: number, isOverview?: boolean) => void } {
  const state = startAt(level, 2);
  const particles = new Particles(createToyMaterial());
  const puffs = vi.spyOn(particles, 'burst');
  const slides = new Slides(level, 2, createToyMaterial(), new Vision(), particles, groundOf(level));
  const play = (seconds: number, isOverview = false): void => {
    for (let frame = 0; frame < seconds * 30; frame++) slides.update(state, state.players.map(({ x, z }) => ({ x, z, height: 0 })), frame / 30, 1 / 30, isOverview);
  };
  return { level, slides, state, puffs, play };
}

function withMouthsRaised(level: Level, raised: number): Level {
  const heights = level.heights.slice();
  for (const { path } of level.slides) heights[path[0]] += raised;
  return { ...level, heights };
}

const crestsOf = ({ group }: Slides): InstancedMesh => group.children[1] as InstancedMesh;
const matricesOf = (slides: Slides): string => Array.from(crestsOf(slides).instanceMatrix.array).map((value) => value.toFixed(3)).join();

it('carries whoever rides one from the top down to the street, on every lane', () => {
  const { level, slides } = stage();
  for (const slide of level.slides) {
    const last = slide.path.length - 1;
    for (const lane of LANES) {
      const [mouth, foot] = [slide.path[0], slide.path[last]].map((cell) => level.heights[cell] * RELIEF.levelHeight);
      const heights = [0.6, 0.9, 1.4, last - 1, last - 0.5].map((along) => {
        const { x, z } = placeOnSlide(level, slide, along, lane);
        return slides.footingAt(x, z)!.y;
      });
      expect(heights[0]).toBeGreaterThan(mouth + 1.2);
      expect(heights[4]).toBeCloseTo(foot, 0);
      expect([...heights].sort((a, b) => b - a)).toEqual(heights);
    }
  }
  slides.dispose();
});

it('never sinks into the ground, and steps on and off it at the height of the street', () => {
  const levels = [1, 2, 3].map((seed) => generateLevel('hard', seed, 0, 'redes'));
  for (const own of levels.flatMap((level) => [0, 1, 2].map((raised) => withMouthsRaised(level, raised)))) {
    const { slides } = stage(own);
    const groundAt = groundOf(own);
    for (const slide of own.slides) {
      const last = slide.path.length - 1;
      let before = groundAt(centreX(own.size, slide.path[0]), centreZ(own.size, slide.path[0]));
      for (let along = 0; along <= last; along += 0.01) {
        const { x, z } = placeOnSlide(own, slide, along, 0);
        const footing = slides.footingAt(x, z);
        const y = footing?.y ?? groundAt(x, z);
        if (footing) expect(footing.lift).toBeGreaterThanOrEqual(-0.001);
        expect(Math.abs(y - before)).toBeLessThan(0.25);
        before = y;
      }
      expect(before).toBeCloseTo(own.heights[slide.path[last]] * RELIEF.levelHeight);
    }
    slides.dispose();
  }
});

it('tilts the mark of the player with the slope and leaves the streets flat', () => {
  const { level, slides } = stage();
  const [slide] = level.slides;
  const side = sideOfSlide(level.size, slide);
  const { x, z } = placeOnSlide(level, slide, 1.6, 0);
  const { alongX, alongZ } = slides.footingAt(x, z)!;
  expect(alongX * STEP_X[side] + alongZ * STEP_Z[side]).toBeLessThan(-0.1);
  expect(Math.abs(alongX * STEP_Z[side]) + Math.abs(alongZ * STEP_X[side])).toBeCloseTo(0);
  expect(slides.footingAt(x + STEP_Z[side] * MAZE.cell, z + STEP_X[side] * MAZE.cell)).toBeNull();
  expect(slides.footingAt(0, 0)).toBeNull();
  slides.dispose();
});

it('shows the slides in the race and flat ribbons in the overview', () => {
  const { slides, play } = stage();
  const [bodies] = slides.group.children;
  play(0.1);
  expect([bodies.visible, slides.ribbons.visible]).toEqual([true, false]);
  play(0.1, true);
  expect([bodies.visible, slides.ribbons.visible, crestsOf(slides).visible]).toEqual([false, true, false]);
  slides.dispose();
});

it('keeps the water flowing, but still and dry when the movement is reduced', () => {
  const { level, slides, state, puffs, play } = stage();
  const water = level.slides.findIndex(({ kind }) => kind === 'water');
  state.players[0].slide = { ...seatOn(water), seatTicks: 0 };
  play(0.1);
  const before = matricesOf(slides);
  play(1);
  expect(matricesOf(slides)).not.toBe(before);
  expect(puffs).toHaveBeenCalled();
  slides.isStill = true;
  play(0.1);
  const still = matricesOf(slides);
  puffs.mockClear();
  play(1);
  expect(matricesOf(slides)).toBe(still);
  expect(puffs).not.toHaveBeenCalled();
  slides.dispose();
});

it.each(DIFFICULTIES)('draws all the slides of %s together and inside the budget', (difficulty) => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const { slides } = stage(generateLevel(difficulty, seed, 0, 'redes'));
    const { geometry } = slides.group.children[0] as Mesh;
    expect(geometry.getAttribute('position').count / 3).toBeLessThanOrEqual(RACE_BUDGET);
    slides.dispose();
  }
});

it('gives everything back and draws nothing where there are none', () => {
  const { slides, play } = stage(generateLevel('normal', 5));
  play(0.1, true);
  play(0.2);
  expect(slides.group.children.map(({ visible }) => visible)).toEqual([false, false, false]);
  const freed = vi.fn();
  slides.group.traverse((part) => part instanceof Mesh && part.geometry.addEventListener('dispose', freed));
  slides.dispose();
  expect(freed).toHaveBeenCalledTimes(3);
});
