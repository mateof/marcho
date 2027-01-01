import { DataTexture } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Sculpt } from '../../src/characters/Sculpt';
import { Owned } from '../../src/render/core/Owned';
import { ShapeBuilder } from '../../src/render/core/ShapeBuilder';
import { WorldView } from '../../src/render/WorldView';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { generateLevel } from '../../src/sim/maze/generate';
import type { Level } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';

const MOST_AT_ONCE = 0.35;

beforeEach(stubCanvas);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function assemble(level: Level): Generator<number, WorldView> {
  const entrants = (['maruxa', 'suso', 'pura', 'anxo'] as const).map((role) => ({ role }));
  return WorldView.assemble({ level, entrants, atlas: new DataTexture(), speech: () => 'Ola' });
}

it.each(PLAYABLE_MAPS)('stops for breath while it builds %s, so the loading screen never freezes', (map) => {
  let vertices = 0;
  const build = ShapeBuilder.prototype.build;
  vi.spyOn(ShapeBuilder.prototype, 'build').mockImplementation(function (this: ShapeBuilder, ...options) {
    const shape = build.apply(this, options);
    vertices += shape.getAttribute('position').count;
    return shape;
  });
  const sculpt = Sculpt.prototype.build;
  vi.spyOn(Sculpt.prototype, 'build').mockImplementation(function (this: Sculpt, ...options) {
    const shape = sculpt.apply(this, options);
    vertices += shape.getAttribute('position').count;
    return shape;
  });
  const parts: number[] = [];
  const shares: number[] = [];
  const steps = assemble(generateLevel('hard', 3, 0, map));
  let before = 0;
  let step = steps.next();
  while (!step.done) {
    shares.push(step.value);
    step = steps.next();
    parts.push(vertices - before);
    before = vertices;
  }
  step.value.dispose();
  expect(Math.max(...parts) / vertices).toBeLessThan(MOST_AT_ONCE);
  expect(shares).toEqual([...shares].sort((a, b) => a - b));
});

it('gives back whatever it had built, wherever it is told to stop', () => {
  const level = generateLevel('easy', 3, 0, 'redes');
  const keep = Owned.prototype.keep;
  let hasEnded = false;
  for (let stop = 1; !hasEnded; stop++) {
    const givenBack: (() => boolean)[] = [];
    vi.spyOn(Owned.prototype, 'keep').mockImplementation(function (this: Owned, item) {
      const dispose = vi.spyOn(item, 'dispose');
      givenBack.push(() => dispose.mock.calls.length > 0);
      return keep.call(this, item) as typeof item;
    });
    const steps = assemble(level);
    for (let taken = 0; taken < stop && !hasEnded; taken++) hasEnded = steps.next().done ?? false;
    if (!hasEnded) steps.return(undefined as never);
    expect(hasEnded || givenBack.every((isGivenBack) => isGivenBack()), `stopped at ${stop}`).toBe(true);
    vi.restoreAllMocks();
  }
});
