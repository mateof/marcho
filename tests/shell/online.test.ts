import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../../src/game/contract';
import { OnlineRoom } from '../../src/net/OnlineRoom';
import { Shell } from '../../src/shell/Shell';
import { ProfileStore } from '../../src/storage/profile';
import { CALM, FakeClock, FakeServer } from '../support/fakeRoom';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage } from '../support/fakeDom';
import { FakeView } from '../support/fakeView';

const online = vi.hoisted(() => ({ link: undefined as MatchSetup['link'] }));

vi.mock('../../src/shell/plan', async (original) => {
  const plan = await original<typeof import('../../src/shell/plan')>();
  return { ...plan, planMatch: (...given: Parameters<typeof plan.planMatch>): MatchSetup => ({ ...plan.planMatch(...given), rules: { slaps: false, items: false }, link: online.link }) };
});

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));

let page: FakePage;

async function arriveAt(tick: number): Promise<ProfileStore> {
  const view = new FakeView();
  const overlay = new FakeElement('div');
  page.document.body.append(overlay);
  const store = new ProfileStore('gl', null);
  new Shell(view, new FakeElement('canvas') as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
  overlay.querySelector('.home .primary')!.click();
  await vi.advanceTimersByTimeAsync(5000);
  Object.assign(view.state, { tick });
  Object.assign(view.state.players[0], { mode: 'out', exit: 0, finishedAt: tick });
  view.hear([{ type: 'finish', player: 0, exit: 0 }], view.state, view.level);
  return store;
}

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  online.link = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the time of a race alone and opens no connection', async () => {
  const connections = [vi.fn(), vi.fn(), vi.fn()];
  ['WebSocket', 'EventSource', 'fetch'].forEach((name, index) => vi.stubGlobal(name, connections[index]));
  const touched = vi.fn();
  Object.defineProperty(window, 'trebello', { configurable: true, get: touched });
  const store = await arriveAt(1800);
  expect(store.profile.records.easy).toBe(30);
  for (const asked of [...connections, touched]) expect(asked).not.toHaveBeenCalled();
});

it('keeps no time of a race online', async () => {
  online.link = new OnlineRoom(new FakeServer(new FakeClock(), 1).join(CALM));
  expect((await arriveAt(1800)).profile.records.easy).toBeNull();
});
