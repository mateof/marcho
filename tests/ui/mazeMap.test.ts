import { describe, expect, it } from 'vitest';
import { touchingStretches } from '../../src/ui/MazeMap';

describe('threads on the map', () => {
  it('break where a setback made the player jump', () => {
    expect(touchingStretches(21, [0, 1, 2, 23, 100, 101])).toEqual([[0, 1, 2, 23], [100, 101]]);
  });
});
