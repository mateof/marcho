import { beforeEach, expect, it, vi } from 'vitest';
import { LANGUAGES } from '../../src/i18n/languages';
import { mapText } from '../../src/i18n/maps';
import { Shell } from '../../src/shell/Shell';
import { neighbourName } from '../../src/i18n/neighbours';
import { castFor } from '../../src/sim/cast';
import { fingerprint } from '../../src/sim/fingerprint';
import { generateLevel } from '../../src/sim/maze/generate';
import { MAP_IDS, type MapId } from '../../src/sim/types';
import { type KeyValueStore, type MapChoice, ProfileStore } from '../../src/storage/profile';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage, send } from '../support/fakeDom';
import { fakePad } from '../support/fakePads';
import { FakeView } from '../support/fakeView';

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));
vi.mock('../../src/sim/maps', async (original) => {
  const { TRIALS, withTrialRules } = await import('../support/trialMaps');
  return withTrialRules(await original<typeof import('../../src/sim/maps')>(), TRIALS);
});
vi.mock('../../src/render/maps', async (original) => {
  const { TRIALS, withTrialLooks } = await import('../support/trialMaps');
  return withTrialLooks(await original<typeof import('../../src/render/maps')>(), TRIALS);
});

let page: FakePage;
let view: FakeView;
let overlay: FakeElement;
let store: ProfileStore;
let frames: ((now: number) => void)[];
let now = 0;

const find = (selector: string): FakeElement => {
  const node = overlay.querySelectorAll(selector).find((found) => found.offsetParent !== null);
  if (!node) throw new Error(`Nothing at ${selector}`);
  return node;
};
const cards = (): FakeElement[] => overlay.querySelectorAll('input[name="map"]');
const chosen = (): string | null => cards().find(({ checked }) => checked)?.getAttribute('value') ?? null;
const cardOf = (map: MapChoice): FakeElement => cards().find((card) => card.getAttribute('value') === map)!;
const choose = (map: MapChoice): void => cardOf(map).click();
const textOf = (map: MapChoice): string => cardOf(map).closest('label')!.textContent;

function pass(seconds: number): void {
  for (let frame = 0; frame < seconds * 60; frame++) {
    now += 1000 / 60;
    for (const run of frames.splice(0)) run(now);
  }
}

function open({ settings = {}, ...saved }: { settings?: object; records?: object; mapRecords?: object } = {}): void {
  const kept = new Map([['marcho:profile', JSON.stringify({ settings: { items: false, ...settings }, ...saved })]]);
  const disk: KeyValueStore = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
  view = new FakeView();
  overlay = new FakeElement('div');
  page.document.body.replaceChildren(overlay);
  store = new ProfileStore('gl', disk);
  new Shell(view, new FakeElement('canvas') as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
}

async function race(tick: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(5000);
  Object.assign(view.state.players[0], { mode: 'out', exit: 0, finishedAt: tick });
  view.state.tick = tick;
  view.hear([{ type: 'finish', player: 0, exit: 0 }], view.state, view.level);
  view.follow(view.state, view.level);
}

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  frames = [];
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
  vi.stubGlobal('cancelAnimationFrame', () => {});
  open();
});

it('offers a random place and then the seven maps in order, with the chosen one marked, counted and described', () => {
  overlay.querySelectorAll('.card')[1].click();
  expect(cards().map((card) => card.getAttribute('value'))).toEqual(['random', ...MAP_IDS]);
  expect(chosen()).toBe('porto');
  choose('redes');
  expect(chosen()).toBe('redes');
  expect(find('.race .map-words').textContent).toBe('RedesAínda sen marcaRedes sen coberturaAs únicas redes nas que paga a pena quedar enganchado.Labirinto novo en cada carreira');
  expect(find('.map-count').textContent).toBe('6 de 7');
  expect(find('.race .postcard img').getAttribute('src')).toBe('trial-redes.webp');
  expect(store.profile.settings.map).toBe('redes');
});

it('tells the screen reader the nickname, the best time and the place of each map', () => {
  open({ mapRecords: { redes: { normal: 72 } }, settings: { difficulty: 'normal' } });
  expect(textOf('redes')).toBe('RedesRedes sen cobertura. Mellor marca en Présa: 1:12.0. 6 de 7');
  expect(textOf('porto')).toBe('Porto MarcharAínda sen marca. 1 de 7');
});

it('flags only the maps with a time on the chosen difficulty', () => {
  open({ records: { easy: 50 }, mapRecords: { vigo: { easy: 60 }, redes: { hard: 90 } } });
  const flagged = (): MapId[] => MAP_IDS.filter((map) => !cardOf(map).closest('label')!.querySelector('.map-flag')!.hidden);
  expect(flagged()).toEqual(['porto', 'vigo']);
  overlay.querySelectorAll('.card')[1].click();
  overlay.querySelectorAll('input[name="difficulty"]')[2].click();
  expect(flagged()).toEqual(['redes']);
});

it('races on the chosen map, keeps its time apart and stays there for the rematch', async () => {
  open({ records: { easy: 20 } });
  overlay.querySelectorAll('.card')[1].click();
  choose('corme');
  find('.race .primary').click();
  expect(overlay.querySelector('.loading-map')?.textContent).toBe('CormeSe te cruzas con alguén, xa sodes familia.');
  await race(1800);
  expect(store.profile.mapRecords).toEqual({ corme: { easy: 30, normal: null, hard: null } });
  expect(store.profile.records.easy).toBe(20);
  find('.hud-results').click();
  find('.results-foot .primary').click();
  await vi.advanceTimersByTimeAsync(5000);
  expect(view.setups.map(({ map }) => map)).toEqual(['corme', 'corme']);
});

it('introduces while it loads the neighbours of the chosen map', () => {
  open({ settings: { map: 'redes' } });
  find('.home .primary').click();
  const [{ difficulty, round }] = view.setups;
  const [own, others] = (['redes', 'porto'] as const).map((map) => castFor(difficulty, round, map).map((id) => neighbourName(id, 'gl')));
  expect(own).not.toEqual(others);
  expect(overlay.querySelectorAll('.loading .cast li').map(({ textContent }) => textContent)).toEqual(own);
});

it('moves the strip until the chosen map is in the middle', () => {
  overlay.querySelectorAll('.card')[1].click();
  const row = overlay.querySelector('.maps .choice-row')!;
  Object.assign(row, { clientWidth: 200, scrollLeft: 0 });
  cards().forEach((card, index) => Object.assign(card.closest('label')!, { offsetLeft: index * 80, offsetWidth: 72 }));
  choose('redes');
  expect(row.scrollLeft + 100).toBe(6 * 80 + 36);
  choose('coruna');
  expect(row.scrollLeft + 100).toBe(2 * 80 + 36);
});

it('goes from the results to the strip of maps, and from there to the card of the race', async () => {
  find('.home .primary').click();
  await race(1800);
  find('.hud-results').click();
  overlay.querySelectorAll('.trio button')[1].click();
  expect(page.document.activeElement).toBe(cardOf('porto'));
  send(page.window, 'keydown', { code: 'Escape' });
  expect(page.document.activeElement).toBe(overlay.querySelectorAll('.card')[1]);
});

it('changes the map with the cross of a gamepad and says it at home', () => {
  const pad = fakePad();
  page.gamepads = [pad];
  const tap = (button: number): void => {
    pad.hold(button);
    pass(0.05);
    pad.hold(button, false);
    pass(0.05);
  };
  overlay.querySelectorAll('.card')[1].click();
  pass(0.1);
  cardOf('porto').focus();
  tap(15);
  tap(15);
  expect(chosen()).toBe('vigo');
  tap(14);
  expect(chosen()).toBe('coruna');
  tap(1);
  expect(overlay.querySelectorAll('.card')[1].textContent).toBe('A CoruñaPaseo · 2 rivais · Aínda sen marca');
});

it('draws a new place and a new maze for every race and every rematch, and keeps the choice as random', async () => {
  overlay.querySelectorAll('.card')[1].click();
  choose('random');
  find('.race .primary').click();
  for (let turn = 0; turn < 12; turn++) {
    const { map } = view.setups[view.setups.length - 1];
    expect(overlay.querySelector('.loading-map')?.textContent).toContain(mapText(map, 'gl').name);
    await race(1800);
    find('.hud-results').click();
    find('.results-foot .primary').click();
  }
  const { setups } = view;
  for (const [index, setup] of setups.slice(1).entries()) {
    expect(setup.map).not.toBe(setups[index].map);
    expect(setup.seed).not.toBe(setups[index].seed);
  }
  const [first, second] = setups.map(({ difficulty, seed }) => fingerprint({ ...generateLevel(difficulty, seed), seed: 0, attempt: 0 }));
  expect(first).not.toBe(second);
  expect(store.profile.settings.map).toBe('random');
});

it('repeats the place and the maze when asked for the same one, and gives the time to the place that came up', async () => {
  open({ settings: { map: 'random' } });
  find('.home .primary').click();
  await race(1800);
  const [{ map }] = view.setups;
  expect(store.bestTime('easy', map)).toBe(30);
  expect(MAP_IDS.filter((id) => store.bestTime('easy', id) !== null)).toEqual([map]);
  find('.hud-results').click();
  overlay.querySelectorAll('.trio button')[0].click();
  await race(1200);
  expect(view.setups[1]).toBe(view.setups[0]);
  expect(store.bestTime('easy', map)).toBe(30);
});

it('says of the random place that each one keeps its own time, without a count, a flag or a single time', () => {
  open({ settings: { map: 'random' }, records: { easy: 20 } });
  expect(overlay.querySelectorAll('.card')[1].textContent).toBe('Ao chouPaseo · 2 rivais');
  overlay.querySelectorAll('.card')[1].click();
  expect(find('.race .map-words').textContent).toBe('Ao chouCada sitio garda a súa marcaA sorte decide onde che toca.Labirinto novo en cada carreira');
  expect(textOf('random')).toBe('Ao chouCada sitio garda a súa marca');
  expect(overlay.querySelector('.map-count')?.textContent).toBe('');
  expect(cardOf('random').closest('label')!.querySelector('.map-flag')!.hidden).toBe(true);
  expect(find('.race .postcard').children.map(({ tag }) => tag)).toEqual(['svg']);
});

it('shows the drawing of the map when its postcard cannot load', () => {
  overlay.querySelectorAll('.card')[1].click();
  const postcard = find('.race .postcard');
  expect(postcard.children.map(({ tag }) => tag)).toEqual(['svg', 'img']);
  postcard.children[1].dispatchEvent(new Event('error'));
  expect(postcard.children.map(({ tag }) => tag)).toEqual(['svg']);
});

it('asks again for a postcard that failed when the screen opens, but not every time that something changes', () => {
  const openRace = (): void => overlay.querySelectorAll('.card')[1].click();
  const tags = (screen: string): string[] => find(`${screen} .postcard`).children.map(({ tag }) => tag);
  const failIn = (screen: string): void => void find(`${screen} .postcard`).children[1].dispatchEvent(new Event('error'));
  openRace();
  failIn('.race');
  overlay.querySelectorAll('input[name="difficulty"]')[2].click();
  expect(tags('.race')).toEqual(['svg']);
  send(page.window, 'keydown', { code: 'Escape' });
  openRace();
  expect(tags('.race')).toEqual(['svg', 'img']);
  const [, picture] = find('.race .postcard').children;
  send(page.window, 'keydown', { code: 'Escape' });
  openRace();
  expect(find('.race .postcard').children[1]).toBe(picture);
  find('.race .primary').click();
  failIn('.loading');
  send(page.window, 'keydown', { code: 'Escape' });
  find('.home .primary').click();
  expect(tags('.loading')).toEqual(['svg', 'img']);
});

it.each(LANGUAGES)('writes a line for each map in %s and leaves the nicknames in Galician', (language) => {
  const texts = MAP_IDS.map((map) => mapText(map, language));
  expect(new Set(texts.map(({ line }) => line)).size).toBe(7);
  expect(texts.map(({ nickname }) => nickname)).toEqual(MAP_IDS.map((map) => mapText(map, 'gl').nickname));
  for (const { name, line } of texts) expect([name, line].join(), name).not.toMatch(/\u2014|^,|,$/);
});
