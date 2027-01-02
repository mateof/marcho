import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../../src/game/contract';
import { OnlineRoom } from '../../src/net/OnlineRoom';
import { ProfileStore } from '../../src/storage/profile';
import { CALM, FakeClock, FakeServer } from '../support/fakeRoom';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage } from '../support/fakeDom';
import { FakeView } from '../support/fakeView';

const online = vi.hoisted(() => ({ link: undefined as MatchSetup['link'] }));
const shown = vi.hoisted(() => ({ view: undefined as FakeView | undefined }));

vi.mock('../../src/game/createGameView', () => ({ createGameView: () => shown.view }));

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
  shown.view = view;
  const [, overlay] = ['scene', 'overlay'].map((id) => {
    const node = new FakeElement(id === 'scene' ? 'canvas' : 'div');
    node.setAttribute('id', id);
    page.document.body.append(node);
    return node;
  });
  vi.resetModules();
  await import('../../src/main');
  await vi.advanceTimersByTimeAsync(0);
  overlay.querySelector('.home .primary')!.click();
  await vi.advanceTimersByTimeAsync(5000);
  Object.assign(view.state, { tick });
  Object.assign(view.state.players[0], { mode: 'out', exit: 0, finishedAt: tick });
  view.hear([{ type: 'finish', player: 0, exit: 0 }], view.state, view.level);
  return new ProfileStore('gl');
}

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  const saved = new Map<string, string>();
  Object.assign(page.window, { localStorage: { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => void saved.set(key, value) } });
  Object.assign(page.document, { fonts: { add: () => {} } });
  Object.assign(navigator, { languages: ['gl'] });
  vi.stubGlobal('location', { href: 'https://trebello.example.com/game/' });
  vi.stubGlobal('FontFace', class {
    load(): Promise<void> {
      return Promise.resolve();
    }
  });
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  online.link = undefined;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('keeps the time of a race alone from the start of the page and opens no connection, with rooms at hand', async () => {
  const connections = [vi.fn(), vi.fn(), vi.fn()];
  ['WebSocket', 'EventSource', 'fetch'].forEach((name, index) => vi.stubGlobal(name, connections[index]));
  const [create, join] = [vi.fn(), vi.fn()];
  Object.assign(window, { trebello: { realtime: { available: true, reason: null, role: 'owner', create, join } } });
  const store = await arriveAt(1800);
  expect(store.profile.records.easy).toBe(30);
  for (const asked of [...connections, create, join]) expect(asked).not.toHaveBeenCalled();
});

it('keeps no time of a race online', async () => {
  online.link = new OnlineRoom(new FakeServer(new FakeClock(), 1).join(CALM));
  expect((await arriveAt(1800)).profile.records.easy).toBeNull();
});
