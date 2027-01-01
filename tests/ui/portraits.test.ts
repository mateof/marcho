import { WebGLRenderer } from 'three';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Portraits, PortraitStudio } from '../../src/ui/Portraits';

vi.mock('three', async (original) => ({ ...(await original<typeof import('three')>()), WebGLRenderer: vi.fn() }));
vi.mock('../../src/characters/atlas', () => ({ paintAtlas: () => null }));

let frames: (() => void)[];

beforeEach(() => {
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (run: () => void) => frames.push(run));
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('goes on with the other portraits when the graphics fail for one, and lets it be asked for again', () => {
  const complaint = vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(PortraitStudio.prototype, 'draw').mockReturnValue({ toDataURL: () => 'data:painted' } as unknown as HTMLCanvasElement);
  vi.mocked(WebGLRenderer).mockImplementationOnce(function fail() {
    throw new Error('no context');
  });
  const portraits = new Portraits();
  const [first, second] = [0, 1].map(() => ({ dataset: {}, src: '' }) as unknown as HTMLImageElement);
  const paintAll = (): void => {
    while (frames.length > 0) frames.shift()!();
  };
  portraits.show(first, { id: 'quico', framing: 'face' });
  portraits.show(second, { id: 'herminia', framing: 'face' });
  paintAll();
  expect(second.src).toBe('data:painted');
  expect(complaint).toHaveBeenCalledOnce();
  portraits.show(first, { id: 'quico', framing: 'face' });
  paintAll();
  expect(first.src).toBe('data:painted');
});

it('leaves a frame for the screen to be drawn before it paints the first one', () => {
  const draw = vi.spyOn(PortraitStudio.prototype, 'draw').mockReturnValue({ toDataURL: () => 'data:painted' } as unknown as HTMLCanvasElement);
  const portraits = new Portraits();
  portraits.show({ dataset: {}, src: '' } as unknown as HTMLImageElement, { id: 'quico', framing: 'face' });
  frames.shift()!();
  expect(draw).not.toHaveBeenCalled();
  frames.shift()!();
  expect(draw).toHaveBeenCalledOnce();
});
