import { beforeEach, expect, it, vi } from 'vitest';
import type { MatchSetup } from '../../src/game/contract';
import { Shell } from '../../src/shell/Shell';
import { castFor, chaserOf } from '../../src/sim/cast';
import { PLAYABLE_MAPS } from '../../src/sim/maps';
import { nextRandom } from '../../src/sim/random';
import { DIFFICULTIES } from '../../src/sim/types';
import { ProfileStore } from '../../src/storage/profile';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage } from '../support/fakeDom';
import { FakeView } from '../support/fakeView';

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));

const RACES = 8 * (PLAYABLE_MAPS.length - 1);

let page: FakePage;
let view: FakeView;
let overlay: FakeElement;

function open(settings: object, rounds: object = {}): void {
  view = new FakeView();
  overlay = new FakeElement('div');
  page.document.body.replaceChildren(overlay);
  const store = new ProfileStore('gl', { getItem: () => JSON.stringify({ settings, rounds }), setItem: () => {} });
  new Shell(view, new FakeElement('canvas') as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
}

async function finishRace(): Promise<void> {
  await vi.advanceTimersByTimeAsync(5000);
  Object.assign(view.state.players[0], { mode: 'out', exit: 0, finishedAt: 1800 });
  view.state.tick = 1800;
  view.hear([{ type: 'finish', player: 0, exit: 0 }], view.state, view.level);
  view.follow(view.state, view.level);
  overlay.querySelector('.hud-results')!.click();
}

async function raceTimes(races: number): Promise<readonly MatchSetup[]> {
  overlay.querySelector('.home .primary')!.click();
  for (let race = 1; race < races; race++) {
    await finishRace();
    overlay.querySelector('.results-foot .primary')!.click();
  }
  await finishRace();
  return view.setups;
}

const chaserIn = ({ difficulty, round, map }: MatchSetup): string => chaserOf(castFor(difficulty, round, map));

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

it.each(DIFFICULTIES)('brings both chasers to every map in a few races at random on %s, also with an old profile', async (difficulty) => {
  const luck = { seed: 1 };
  const drawn = vi.spyOn(Math, 'random').mockImplementation(() => nextRandom(luck));
  for (const played of [0, 5]) {
    open({ map: 'random', difficulty }, { [difficulty]: played });
    const setups = await raceTimes(RACES);
    expect(setups).toHaveLength(RACES);
    for (const map of PLAYABLE_MAPS) {
      const chasers = setups.filter((setup) => setup.map === map).map(chaserIn);
      expect([...new Set(chasers)].sort(), `${map} after ${played} rounds`).toEqual(['cans', 'xabaril']);
    }
  }
  drawn.mockRestore();
});

it.each(PLAYABLE_MAPS)('changes the chaser in every rematch on %s when it was chosen by hand', async (map) => {
  open({ map });
  const chasers = (await raceTimes(4)).map(chaserIn);
  expect(chasers).toEqual(['xabaril', 'cans', 'xabaril', 'cans']);
});

it('keeps the neighbours when the same maze is asked for, and does not spend a round on it', async () => {
  open({ map: 'redes' });
  await raceTimes(1);
  overlay.querySelectorAll('.trio button')[0].click();
  await finishRace();
  overlay.querySelector('.results-foot .primary')!.click();
  await finishRace();
  expect(view.setups[1]).toBe(view.setups[0]);
  expect(view.setups.map(({ round }) => round)).toEqual([0, 0, 1]);
});
