import { beforeEach, expect, it, vi } from 'vitest';
import { Shell } from '../../src/shell/Shell';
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
vi.mock('../../src/sim/maps', async (original) => ({ ...(await original<typeof import('../../src/sim/maps')>()), PLAYABLE_MAPS: ['porto'] }));

let page: FakePage;
let view: FakeView;
let overlay: FakeElement;
let store: ProfileStore;

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  vi.stubGlobal('requestAnimationFrame', () => 0);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  view = new FakeView();
  overlay = new FakeElement('div');
  page.document.body.append(overlay);
  store = new ProfileStore('gl', null);
  new Shell(view, new FakeElement('canvas') as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
});

it('shows the postcard and the name of the only map, without a strip to choose from', () => {
  overlay.querySelectorAll('.card')[1].click();
  expect(overlay.querySelector('.race .map-words')?.textContent).toBe('Porto MarcharAínda sen marca con falcatruadasA vila onde ninguén quere que marches.Labirinto novo en cada carreira');
  expect(overlay.querySelector('.race .map-nickname')?.hidden).toBe(true);
  expect(overlay.querySelector('.race .postcard img')?.getAttribute('src')).toMatch(/postcard/);
  expect(overlay.querySelectorAll('.map-strip, input[name="map"]')).toEqual([]);
});

it('plays in the only map when the saved choice was a random place, and does not forget the choice', async () => {
  store.profile.settings.map = 'random';
  store.save();
  overlay.querySelectorAll('.card')[1].click();
  overlay.querySelectorAll('input[name="difficulty"]')[1].click();
  expect(overlay.querySelector('.race .map-words')?.textContent).toContain('Porto MarcharAínda sen marca con falcatruadas');
  expect(overlay.querySelectorAll('.card')[1].textContent).toBe('Porto MarcharPrésa · 2 rivais · Aínda sen marca con falcatruadas');
  overlay.querySelector('.race .primary')?.click();
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.setups.map(({ map }) => map)).toEqual(['porto']);
  expect(store.profile.settings.map).toBe('random');
});
