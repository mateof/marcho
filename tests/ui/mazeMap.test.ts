import { describe, expect, it } from 'vitest';
import { generateLevel } from '../../src/sim/maze/generate';
import { isSolid } from '../../src/sim/maze/blocks';
import { centreX, centreZ } from '../../src/sim/space';
import { MAZE } from '../../src/sim/tuning';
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

describe('the relief on the map', () => {
  const drawn = (level: ReturnType<typeof generateLevel>): { lines: string[]; styles: Set<unknown> } => {
    const lines: string[] = [];
    const styles = new Set<unknown>();
    const known: Record<string, unknown> = {
      moveTo: (x: number, z: number) => lines.push(`from ${x.toFixed(1)} ${z.toFixed(1)}`),
      lineTo: (x: number, z: number) => lines.push(`to ${x.toFixed(1)} ${z.toFixed(1)}`),
    };
    const pen = new Proxy(known, {
      get: (kept, name: string) => kept[name] ?? (() => undefined),
      set: (_, name, value) => {
        if (name === 'strokeStyle' || name === 'fillStyle') styles.add(value);
        return true;
      },
    });
    drawMazeMap({ width: 0, height: 0, getContext: () => pen } as unknown as HTMLCanvasElement, level, 300);
    return { lines, styles };
  };

  it('draws teeth instead of a wall where one falls', () => {
    const level = generateLevel('normal', 5, 0, 'redes');
    for (const { from, to } of level.drops) {
      const [x, z] = [(centreX(level.size, from) + centreX(level.size, to)) / 2, (centreZ(level.size, from) + centreZ(level.size, to)) / 2];
      const isAlongX = Math.abs(to - from) === 1;
      const half = MAZE.cell / 2;
      const wall = `from ${(isAlongX ? x : x - half).toFixed(1)} ${(isAlongX ? z - half : z).toFixed(1)}`;
      const shut = { ...level, drops: [], passages: level.passages.map((sides, cell) => (cell === from ? level.open[from] : sides)) };
      const count = (lines: readonly string[]): number => lines.filter((line) => line === wall).length;
      expect(count(drawn(shut).lines) - count(drawn({ ...level, drops: [] }).lines)).toBe(1);
      expect(drawn(level).lines.length).toBeGreaterThan(drawn({ ...level, drops: [] }).lines.length + 10);
    }
  });

  it('gives slopes and water their own marks, which Porto Marchar does not have', () => {
    const redes = generateLevel('normal', 5, 0, 'redes');
    const marks = drawn(redes).lines.length;
    expect(marks).toBeGreaterThan(drawn({ ...redes, heights: new Int8Array(redes.heights.length) }).lines.length + 60);
    for (const kind of ['leap', 'ford', 'bridge'] as const) {
      const streams = redes.streams.filter((stream) => stream.kind === kind);
      expect(marks).toBeGreaterThan(drawn({ ...redes, streams: redes.streams.filter((stream) => !streams.includes(stream)) }).lines.length);
    }
    const porto = generateLevel('normal', 5);
    expect([porto.drops, porto.streams]).toEqual([[], []]);
  });
});
