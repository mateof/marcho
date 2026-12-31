import { describe, expect, it } from 'vitest';
import { generateLevel } from '../../src/sim/maze/generate';
import { isSolid } from '../../src/sim/maze/blocks';
import { drawMazeMap, touchingStretches } from '../../src/ui/MazeMap';

describe('threads on the map', () => {
  it('break where a setback made the player jump', () => {
    expect(touchingStretches(21, [0, 1, 2, 23, 100, 101])).toEqual([[0, 1, 2, 23], [100, 101]]);
  });
});

describe('buildings on the map', () => {
  const filled = (map: 'porto' | 'redes'): { boxes: number; solids: number } => {
    const level = generateLevel('normal', 5, 0, map);
    const boxes: number[][] = [];
    const pen = new Proxy({ fillRect: (...box: number[]) => boxes.push(box) } as Record<string, unknown>, {
      get: (known, name: string) => known[name] ?? (() => undefined),
      set: () => true,
    });
    drawMazeMap({ width: 0, height: 0, getContext: () => pen } as unknown as HTMLCanvasElement, level, 300);
    const floorAndPlaza = 2;
    return { boxes: boxes.length - floorAndPlaza, solids: Array.from(level.open, (_, cell) => cell).filter((cell) => isSolid(level, cell)).length };
  };

  it('fills every solid cell, so the map shows the same masses as the town', () => {
    const { boxes, solids } = filled('redes');
    expect(solids).toBeGreaterThan(20);
    expect(boxes).toBe(solids);
  });

  it('fills nothing where the maze only has thin walls', () => {
    expect(filled('porto')).toEqual({ boxes: 0, solids: 0 });
  });
});

it('draws on the map each slide from its mouth to its foot, with the colour of its kind', () => {
  const level = generateLevel('hard', 5, 0, 'redes');
  const strokes: string[] = [];
  const pen = new Proxy({ stroke: () => strokes.push(String(known.strokeStyle)) } as Record<string, unknown>, { get: (own, name: string) => own[name] ?? (() => undefined) });
  const known = pen as Record<string, unknown>;
  drawMazeMap({ width: 0, height: 0, getContext: () => pen } as unknown as HTMLCanvasElement, level, 300);
  const count = (color: string): number => strokes.filter((stroke) => stroke === color).length;
  expect(count('#c3273a')).toBe(level.slides.filter(({ kind }) => kind === 'park').length);
  expect(count('#1f76b8')).toBe(level.slides.filter(({ kind }) => kind === 'water').length);
  expect(count('#c3273a') + count('#1f76b8')).toBe(3);
});
