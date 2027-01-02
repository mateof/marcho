import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PEOPLE } from '../../src/characters/people';
import type { GameView, MatchSetup } from '../../src/game/contract';
import { createGameView } from '../../src/game/createGameView';
import { MatchRun } from '../../src/game/MatchRun';
import { OnlineRun } from '../../src/game/OnlineRun';
import { OnlineRoom } from '../../src/net/OnlineRoom';
import { Showroom } from '../../src/render/Showroom';
import { WorldView } from '../../src/render/WorldView';
import type { MatchState } from '../../src/sim/types';
import { stubCanvas } from '../support/blankCanvas';
import { CALM, FakeClock, FakeServer, raceOf } from '../support/fakeRoom';

const { drawn, asked } = vi.hoisted(() => ({ drawn: [] as unknown[], asked: [] as unknown[] }));

vi.mock('three', async (original) => ({
  ...(await original<typeof import('three')>()),
  WebGLRenderer: class {
    constructor(options: unknown) {
      asked.push(options);
    }
    readonly info = { render: { calls: 1, triangles: 1 }, memory: { geometries: 0, textures: 0 } };
    readonly shadowMap = {};
    readonly renderLists = { dispose(): void {} };
    readonly capabilities = { getMaxAnisotropy: () => 1 };
    render(scene: unknown): void {
      drawn.push(scene);
    }
    async compileAsync(): Promise<void> {}
    setPixelRatio(): void {}
    setSize(): void {}
    setViewport(): void {}
    setScissor(): void {}
    setScissorTest(): void {}
    setClearColor(): void {}
    clear(): void {}
    dispose(): void {}
  },
}));

const setup = (seed: number): MatchSetup => ({ map: 'porto', difficulty: 'easy', seed, round: 0, rules: { slaps: false, items: false }, seats: [{ character: 'maruxa', skill: null }, { character: 'suso', skill: 'easy' }] });
const place = { left: 0, top: 0, width: 300, height: 400 } as DOMRect;

let view: GameView;
let frames: ((now: number) => void)[];
let now = 0;

function pass(seconds: number): void {
  for (let frame = 0; frame < seconds * 60; frame++) {
    now += 1000 / 60;
    for (const run of frames.splice(0)) run(now);
  }
}

function ticks(): number[] {
  const seen: number[] = [];
  view.onFrame(({ tick }: MatchState) => seen.push(tick));
  return seen;
}

describe('createGameView', () => {
  it('asks for a stencil, without which the street above hides the silhouette of whoever is at the foot of a drop', () => {
    expect(asked.at(-1)).toMatchObject({ stencil: true });
  });

  beforeEach(() => {
    stubCanvas();
    drawn.length = 0;
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.stubGlobal('window', globalThis);
    const canvas = Object.assign(new EventTarget(), { clientWidth: 800, clientHeight: 600, getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) });
    view = createGameView(canvas as unknown as HTMLCanvasElement);
  });

  afterEach(() => {
    view.dispose();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('refuses to start before a match is ready', () => {
    expect(() => view.start()).toThrow('Prepare a match before starting it');
  });

  it('tells how the loading goes, from nothing to all', async () => {
    const shares: number[] = [];
    await view.prepare(setup(1), (share) => shares.push(share));
    expect([shares[0], shares.at(-1)]).toEqual([0, 1]);
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
  });

  it('tells the race its frame and what is covered, before and after it is ready', async () => {
    const leaveFree = vi.spyOn(WorldView.prototype, 'leaveFree');
    view.setFreeArea('race', place);
    view.setCovered([place]);
    await view.prepare(setup(1), () => {});
    expect(leaveFree).toHaveBeenLastCalledWith(place, [place]);
    view.setCovered([]);
    expect(leaveFree).toHaveBeenLastCalledWith(place, []);
  });

  it('keeps the match still until it starts, and while it is paused', async () => {
    const seen = ticks();
    await view.prepare(setup(1), () => {});
    pass(0.5);
    expect(seen).toEqual([]);
    view.start();
    pass(0.5);
    const { length } = seen;
    expect(seen.at(-1)).toBeGreaterThan(seen[0]);
    view.setPaused(true);
    pass(1);
    expect(seen).toHaveLength(length);
    view.setPaused(false);
    pass(0.1);
    expect(seen[length] - seen[length - 1]).toBeLessThan(5);
  });

  it('goes on with a race online behind the menu, with the own player still', async () => {
    const clock = new FakeClock();
    const link = new OnlineRoom(new FakeServer(clock, 1).join(CALM), () => clock.now);
    const race = raceOf({ map: 'porto', difficulty: 'easy', seed: 1 }, 1, 1);
    const ask = vi.spyOn(OnlineRun.prototype, 'advance');
    const seen = ticks();
    await view.prepare({ ...race, own: 0, link }, () => {});
    clock.pass(100);
    link.startRace(race);
    view.start();
    const passOnline = (seconds: number): void => {
      for (let frame = 0; frame < seconds * 60; frame++) {
        clock.pass(1000 / 60);
        pass(1 / 60);
      }
    };
    passOnline(1);
    view.setInput({ x: 127, z: 0, jump: false, act: false, item: false });
    const before = seen.at(-1)!;
    view.setPaused(true);
    passOnline(1);
    expect(seen.at(-1)! - before).toBeGreaterThan(50);
    expect((ask.mock.contexts[0] as OnlineRun).input.x).toBe(0);
  });

  it('abandons a loading when another match takes its place, and gives back what it had built', async () => {
    const started = vi.spyOn(MatchRun.prototype, 'advance');
    const first = view.prepare(setup(1), () => {});
    const second = view.prepare(setup(2), () => {});
    await expect(first).rejects.toMatchObject({ name: 'AbortError' });
    await second;
    view.start();
    pass(0.1);
    expect(started.mock.contexts.every((run) => (run as MatchRun).level.seed === 2)).toBe(true);
  });

  it('lets the page breathe while it looks for a maze, and forgets it if somebody leaves', async () => {
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += 20));
    const assemble = vi.spyOn(WorldView, 'assemble');
    let breaths = 0;
    const breathing = setInterval(() => {
      breaths += 1;
      if (breaths === 5) view.showCharacter('maruxa', PEOPLE.maruxa.outfit, place);
    }, 0);
    await expect(view.prepare({ ...setup(1), map: 'redes' }, () => {})).rejects.toMatchObject({ name: 'AbortError' });
    clearInterval(breathing);
    expect(breaths).toBeGreaterThanOrEqual(5);
    expect(assemble).not.toHaveBeenCalled();
  });

  it.each([
    ['the character', () => view.showCharacter('maruxa', PEOPLE.maruxa.outfit, place)],
    ['the menu', () => view.showBackdrop()],
  ])('gives back a half built world when %s takes its place', async (_, leave) => {
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += 20));
    const dispose = vi.spyOn(WorldView.prototype, 'dispose');
    const seen = ticks();
    let hasLeft = false;
    const loading = view.prepare(setup(1), (share) => {
      if (share <= 0.4 || hasLeft) return;
      hasLeft = true;
      leave();
    });
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
    expect(dispose).toHaveBeenCalledOnce();
    expect(() => view.start()).toThrow('Prepare a match before starting it');
    pass(0.2);
    expect(seen).toEqual([]);
  });

  it('draws the match left behind only once while the next one loads, and again if the window changes', async () => {
    await view.prepare(setup(1), () => {});
    view.start();
    pass(0.1);
    const loading = view.prepare(setup(2), () => {});
    drawn.length = 0;
    pass(0.5);
    expect(drawn).toHaveLength(1);
    view.resize();
    pass(0.5);
    expect(drawn).toHaveLength(2);
    await loading;
    drawn.length = 0;
    pass(0.5);
    expect(drawn.length).toBeGreaterThan(20);
  });

  it('keeps the next match still until it starts, though the one before was running', async () => {
    const seen = ticks();
    await view.prepare(setup(1), () => {});
    view.start();
    pass(0.5);
    const { length } = seen;
    const rematch = view.prepare(setup(1), () => {});
    pass(0.5);
    await rematch;
    pass(0.5);
    expect(seen).toHaveLength(length);
    view.start();
    pass(0.1);
    expect(seen[length]).toBeLessThan(seen[length - 1]);
  });

  const abandonLater = (): void => {
    view.prepare(setup(2), () => {}).catch((error: unknown) => expect(error).toMatchObject({ name: 'AbortError' }));
  };

  it.each([
    ['another match', 0.05, abandonLater],
    ['the character', 0.05, () => view.showCharacter('maruxa', PEOPLE.maruxa.outfit, place)],
    ['the character', 0.2, () => view.showCharacter('maruxa', PEOPLE.maruxa.outfit, place)],
  ])('gives back the streets when %s comes after %s of the loading', async (_, from, leave) => {
    let clock = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => (clock += 20));
    const dispose = vi.spyOn(WorldView.prototype, 'dispose');
    let disposedWhenLeaving = -1;
    const loading = view.prepare(setup(1), (share) => {
      if (share <= from || disposedWhenLeaving >= 0) return;
      disposedWhenLeaving = dispose.mock.calls.length;
      expect(share).toBeLessThan(0.4);
      leave();
    });
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
    expect([disposedWhenLeaving, dispose.mock.calls.length]).toEqual([0, 1]);
  });

  it('leaves the match for the character and draws only the showroom', async () => {
    const dispose = vi.spyOn(WorldView.prototype, 'dispose');
    const showroom = vi.spyOn(Showroom.prototype, 'show');
    const seen = ticks();
    await view.prepare(setup(1), () => {});
    view.start();
    view.showCharacter('suso', PEOPLE.suso.outfit, place);
    drawn.length = 0;
    pass(0.2);
    expect(dispose).toHaveBeenCalledOnce();
    expect(seen).toEqual([]);
    expect(new Set(drawn)).toEqual(new Set([(showroom.mock.contexts[0] as Showroom).scene]));
  });

  it('stops everything when it is thrown away in the middle of a loading', async () => {
    const loading = view.prepare(setup(1), () => {});
    view.dispose();
    await expect(loading).rejects.toMatchObject({ name: 'AbortError' });
  });
});
