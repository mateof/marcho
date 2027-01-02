import { expect, it } from 'vitest';
import { Easing } from '../../src/game/Easing';
import { Heard, isForetold } from '../../src/game/Heard';
import type { Snapshot } from '../../src/render/WorldView';
import type { SimEvent } from '../../src/sim/types';

const at = (x: number): Snapshot => ({ places: [{ x, z: 0, height: 0 }], chaser: { x: 0, z: 0 }, pack: [], movers: [], gulls: [], bodies: [] }) as unknown as Snapshot;
const jump: SimEvent = { type: 'jump', player: 2 };

it('slides to the right place in about a tenth of a second', () => {
  const easing = new Easing();
  easing.note(at(1), at(2));
  const seen = [0, 1, 2, 3, 4, 5, 6].map((frame) => {
    if (frame > 0) easing.fade(1 / 60);
    return easing.ease(at(2)).places[0].x;
  });
  expect(seen[0]).toBe(1);
  expect(seen).toEqual([...seen].sort((a, b) => a - b));
  expect(seen[6]).toBeGreaterThan(1.9);
});

it('does not drag anybody across the maze', () => {
  const easing = new Easing();
  easing.note(at(1), at(9));
  expect(easing.ease(at(9)).places[0].x).toBe(9);
});

it('tells ahead only what depends on the own player', () => {
  const told: SimEvent[] = [{ type: 'go' }, jump, { type: 'jump', player: 0 }, { type: 'trick', player: 2, trick: 'slap', by: 0 }, { type: 'finish', player: 2, exit: 0 }, { type: 'over' }];
  expect(told.map((event) => isForetold(event, 2))).toEqual([true, true, false, false, false, false]);
});

it('does not repeat a sound that is foretold again a little later, nor when it is confirmed', () => {
  const heard = new Heard();
  expect(heard.isNewlyForetold(jump, 100)).toBe(true);
  heard.rewind();
  expect(heard.isNewlyForetold(jump, 103)).toBe(false);
  expect(heard.isNewlyForetold(jump, 120)).toBe(true);
  expect([heard.isNewlyConfirmed(jump, 103), heard.isNewlyConfirmed(jump, 120)]).toEqual([false, false]);
  expect(heard.isNewlyConfirmed(jump, 125)).toBe(true);
});
