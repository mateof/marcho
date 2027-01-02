import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Shell } from '../../src/shell/Shell';
import { mapText } from '../../src/i18n/maps';
import { MESSAGES } from '../../src/i18n/messages';
import { stepMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { centreX, centreZ } from '../../src/sim/space';
import { PLAYABLE_MAPS, rulesOf } from '../../src/sim/maps';
import { fairOf } from '../../src/sim/tricks/fair';
import { ITEM_IDS } from '../../src/sim/tricks/types';
import { GULLS, TICK_RATE } from '../../src/sim/tuning';
import { TURBOS } from '../../src/sim/turbos';
import { DIFFICULTIES, MAP_IDS, type SimEvent } from '../../src/sim/types';
import { type KeyValueStore, ProfileStore } from '../../src/storage/profile';
import { arenaWith, EASTWARDS, STILL } from '../support/arena';
import { FakeAudioContext, installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, FakeResizeObserver, installFakePage, send } from '../support/fakeDom';
import { fakePad } from '../support/fakePads';
import { FakeView } from '../support/fakeView';

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));

let page: FakePage;
let view: FakeView;
let overlay: FakeElement;
let canvas: FakeElement;
let store: ProfileStore;
let frames: ((now: number) => void)[];
let now = 0;

function screen(): string {
  return overlay.dataset.screen;
}

function press(selector: string, index = 0): void {
  const found = overlay.querySelectorAll(selector).filter((node) => node.offsetParent !== null);
  if (!found[index]) throw new Error(`Nothing to press at ${selector}`);
  found[index].click();
}

function key(code: string): void {
  send(page.window, 'keydown', { code });
  send(page.window, 'keyup', { code });
}

function pass(seconds: number): void {
  for (let frame = 0; frame < seconds * 60; frame++) {
    now += 1000 / 60;
    for (const run of frames.splice(0)) run(now);
  }
}

async function race(): Promise<void> {
  press('.home .primary');
  await vi.advanceTimersByTimeAsync(5000);
  view.state.tick = 1;
  view.follow(view.state, view.level);
}

function happen(...events: SimEvent[]): void {
  view.hear(events, view.state, view.level);
  view.follow(view.state, view.level);
}

function getOut(player: number, tick: number): void {
  Object.assign(view.state.players[player], { mode: 'out', exit: 0, finishedAt: tick });
  view.state.tick = tick;
  happen({ type: 'finish', player, exit: 0 });
}

function open(saved: KeyValueStore | null): void {
  view = new FakeView();
  overlay = new FakeElement('div');
  canvas = new FakeElement('canvas');
  page.document.body.append(overlay);
  store = new ProfileStore('gl', saved);
  new Shell(view, canvas as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
}

describe('Shell', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    page = installFakePage();
    installFakeAudio();
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    vi.stubGlobal('location', { reload: vi.fn() });
    open(null);
  });

  it('opens at home with the play button ready', () => {
    expect(screen()).toBe('home');
    expect(page.document.activeElement?.textContent).toBe('Xogar');
    expect(view.scenes).toEqual(['backdrop']);
  });

  it('warns that nothing is kept when there is no storage', () => {
    expect(overlay.querySelector('.home .note')?.hidden).toBe(false);
  });

  it.each([
    ['character', '.card', 0],
    ['race', '.card', 1],
    ['guide', '.home .pair button', 0],
    ['settings', '.home .pair button', 1],
  ])('goes to %s and comes back with Escape to the button that opened it', (id, selector, index) => {
    const opener = overlay.querySelectorAll(selector)[index];
    opener.focus();
    opener.click();
    expect(screen()).toBe(id);
    key('Escape');
    expect(screen()).toBe('home');
    expect(page.document.activeElement).toBe(opener);
  });

  it('shows the chosen character and remembers it', () => {
    press('.card');
    const suso = overlay.querySelectorAll('input[name="person"]').find(({ attributes }) => attributes.get('value') === 'suso');
    suso?.click();
    expect(view.scenes.at(-1)).toBe('suso');
    expect(store.profile.character).toBe('suso');
  });

  it('dresses by surprise and goes back to the own clothes', () => {
    press('.card');
    press('.tab', 1);
    const own = { ...store.profile.outfits.maruxa };
    press('.outfit-panel .stepper-arrow', 1);
    expect(store.profile.outfits.maruxa).not.toEqual(own);
    press('.outfit-panel .pair button', 1);
    expect(store.profile.outfits.maruxa).toEqual(own);
  });

  it('changes every text with the language', () => {
    press('.home .pair button', 1);
    overlay.querySelectorAll('input[name="language"]').find(({ attributes }) => attributes.get('value') === 'en')?.click();
    expect(page.document.documentElement).toMatchObject({ lang: 'en' });
    expect(overlay.querySelector('.home .primary')?.textContent).toBe('Play');
  });

  it('races with the chosen character first and as many rivals as asked, all different', async () => {
    store.profile.settings.rivals = '3';
    await race();
    expect(screen()).toBe('playing');
    expect(view.paused).toBe(false);
    const { seats } = view.setups[0];
    expect(seats[0]).toMatchObject({ character: 'maruxa', skill: null });
    expect(seats.slice(1).every(({ skill }) => skill === 'easy')).toBe(true);
    expect(new Set(seats.map(({ character }) => character)).size).toBe(4);
  });

  it('introduces the eight neighbours while loading', async () => {
    press('.home .primary');
    expect(screen()).toBe('loading');
    expect(overlay.querySelectorAll('.cast img')).toHaveLength(8);
    await vi.advanceTimersByTimeAsync(5000);
  });

  it('forgets a match that was left while loading', async () => {
    press('.home .primary');
    key('Escape');
    expect(screen()).toBe('home');
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen()).toBe('home');
    expect(view.paused).toBe(true);
  });

  it('offers to try again when the maze cannot be prepared, with another seed so that it does not fail again', async () => {
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    view.failing = new Error('no maze');
    press('.home .primary');
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen()).toBe('loading');
    expect(page.document.activeElement?.textContent).toBe('Tentar de novo');
    view.failing = null;
    press('.loading .primary');
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen()).toBe('playing');
    expect(view.setups[1]).toEqual({ ...view.setups[0], seed: expect.any(Number) });
    expect(view.setups[1].seed).not.toBe(view.setups[0].seed);
    expect(complaint).toHaveBeenCalledOnce();
    complaint.mockRestore();
  });

  it('says nothing when another scene takes the place of the maze', async () => {
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    view.failing = new DOMException('Another scene took its place', 'AbortError');
    press('.home .primary');
    await vi.advanceTimersByTimeAsync(5000);
    expect(overlay.querySelector('.loading-actions')?.hidden).toBe(true);
    expect(complaint).not.toHaveBeenCalled();
    complaint.mockRestore();
  });

  it('pauses with P, opens the settings from there and comes back to the race', async () => {
    await race();
    key('KeyP');
    expect(screen()).toBe('pause');
    expect(view.paused).toBe(true);
    press('.dialog-actions .secondary', 3);
    expect(screen()).toBe('settings');
    key('Escape');
    expect(screen()).toBe('pause');
    key('Escape');
    expect(screen()).toBe('playing');
    expect(view.paused).toBe(false);
  });

  it('pauses on its own when the window loses the focus', async () => {
    await race();
    send(page.window, 'blur');
    expect(screen()).toBe('pause');
  });

  it('waits in pause when the window lost the focus while loading', async () => {
    press('.home .primary');
    send(page.window, 'blur');
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen()).toBe('pause');
    expect(view.paused).toBe(true);
  });

  it('starts when the focus came back before the end of the loading', async () => {
    press('.home .primary');
    send(page.window, 'blur');
    send(page.window, 'focus');
    await vi.advanceTimersByTimeAsync(5000);
    expect(screen()).toBe('playing');
  });

  it('does not jump with the button that closes the pause', async () => {
    const pad = fakePad();
    page.gamepads = [pad];
    await race();
    key('Escape');
    pad.hold(0);
    pass(0.05);
    expect(screen()).toBe('playing');
    view.follow(view.state, view.level);
    expect(view.input?.jump).toBe(false);
    pad.hold(0, false);
    pass(0.05);
    view.follow(view.state, view.level);
    pad.hold(0);
    pass(0.05);
    view.follow(view.state, view.level);
    expect(view.input?.jump).toBe(true);
  });

  it.each([
    ['keyboard', 'Moverse: Frechas. Saltar: Espazo.'],
    ['gamepad', 'Moverse: Panca ou cruceta. Saltar: Cruz.'],
  ])('teaches the controls of the %s before the race and until the first move', async (device, text) => {
    const pad = fakePad({ id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)' });
    if (device === 'gamepad') page.gamepads = [pad];
    const help = (): string | null => (overlay.querySelector('.hud-help')?.hidden ? null : (overlay.querySelector('.hud-help')?.textContent ?? null));
    const at = (tick: number): string | null => {
      view.state.tick = tick;
      view.follow(view.state, view.level);
      return help();
    };
    await race();
    if (device === 'gamepad') {
      pass(0.1);
      pad.hold(0);
      pass(0.05);
      pad.hold(0, false);
      pass(0.05);
    }
    expect(at(-600)).toBeNull();
    expect(at(-200)).toBe(text);
    expect(at(-60)).toBe(text);
    expect(at(30)).toBe(text);
    send(page.window, 'keydown', { code: 'ArrowRight' });
    expect(at(31)).toBeNull();
    send(page.window, 'keyup', { code: 'ArrowRight' });
    expect(at(32)).toBeNull();
  });

  it('tells the view what the race display and the touch controls cover', async () => {
    await race();
    const pause = overlay.querySelector('.hud-pause')!;
    pause.box = { left: 12, top: 10, right: 60, bottom: 58, width: 48, height: 48 };
    for (const { notify } of FakeResizeObserver.created) notify();
    expect(view.covered).toContainEqual(pause.box);
    for (const area of view.covered) expect(area).toMatchObject({ width: expect.any(Number) });
    pause.box = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
    send(page.window, 'resize');
    expect(view.covered).not.toContainEqual(pause.box);
  });

  it('covers the race with a notice only for as long as it is shown', async () => {
    await race();
    const notice = overlay.querySelector('.hud-notice')!;
    notice.box = { left: 282, top: 258, right: 562, bottom: 298, width: 280, height: 40 };
    send(page.window, 'resize');
    expect(view.covered).not.toContainEqual(notice.box);
    getOut(1, 100);
    expect(notice.textContent).not.toBe('');
    expect(view.covered).toContainEqual(notice.box);
    pass(3);
    expect(view.covered).not.toContainEqual(notice.box);
  });

  it('puts the controls away after four seconds even if the player stands still', async () => {
    await race();
    view.state.tick = 239;
    view.follow(view.state, view.level);
    expect(overlay.querySelector('.hud-help')?.hidden).toBe(false);
    view.state.tick = 240;
    view.follow(view.state, view.level);
    expect(overlay.querySelector('.hud-help')?.hidden).toBe(true);
  });

  it('does not take the focus on its own inside the frame of another page', () => {
    page.document.body.replaceChildren();
    page = installFakePage();
    Object.assign(page.window, { self: page.window, top: {} });
    vi.stubGlobal('navigator', { ...navigator, userActivation: { hasBeenActive: false }, getGamepads: () => [] });
    open(null);
    expect(page.document.activeElement?.textContent).not.toBe('Xogar');
  });

  it('keeps the hint about a traveller until it is really coming', async () => {
    view.level = { ...view.level, helpers: [], hazards: [{ ...view.level.hazards[0], kind: 'peliqueiro', variant: 'parade', offset: 0, track: view.level.exits[0].path.slice(0, 5) }] };
    await race();
    const { x, z } = view.state.players[0];
    const meet = (isActive: boolean): void => {
      Object.assign(view.state, { tick: 300, movers: [{ hazard: 0, x: x + 2, z, facingX: 1, facingZ: 0, isActive }] });
      pass(5);
      view.follow(view.state, view.level);
    };
    meet(false);
    meet(false);
    expect(store.profile.hintsSeen).not.toContain('peliqueiro');
    meet(true);
    expect(store.profile.hintsSeen).toContain('peliqueiro');
  });

  it('warns of the winged shadow the first time, and then only tells how each drop ended', async () => {
    await race();
    const notice = (): string => overlay.querySelector('.hud-notice b')?.textContent ?? '';
    const tell = (type: 'gullWarns' | 'gullFixes' | 'splat' | 'gullMisses', player: number): string => {
      view.hear([{ type, player }], view.state, view.level);
      return notice();
    };
    const { players: [player], gulls: [gull] } = view.state;
    Object.assign(gull, { x: player.x + 5, z: player.z });
    const before = notice();
    expect(tell('gullFixes', 1)).toBe(before);
    expect(tell('gullWarns', 0)).toBe(before);
    expect(store.profile.hintsSeen).not.toContain('lambona');
    expect(tell('gullFixes', 0)).toBe('Sombra con ás? Frea!');
    expect(tell('splat', 0)).toBe('Premio!');
    expect(tell('gullFixes', 0)).toBe('Premio!');
    Object.assign(gull, { x: player.x + GULLS.radius * 1.5 });
    expect(tell('gullMisses', 0)).toBe('Premio!');
    pass(3);
    expect(tell('gullMisses', 0)).toBe('Por un pelo!');
  });

  it('explains the controls of a slide the first three times that the player rides one, and says when it was a clean run', async () => {
    view.level = generateLevel('normal', 5, 0, 'redes');
    await race();
    const notice = (): string => overlay.querySelector('.hud-notice b')?.textContent ?? '';
    const ride = (player: number, isClean = false): string[] => {
      pass(12);
      const said = (event: SimEvent): string => {
        view.hear([event], view.state, view.level);
        return notice();
      };
      return [said({ type: 'slideStarts', player, slide: 0 }), said({ type: 'slideEnds', player, slide: 0, isClean })];
    };
    const before = notice();
    expect(ride(1, true)).toEqual([before, before]);
    for (let time = 0; time < 3; time++) expect(ride(0)[0]).toMatch(/^Tobogán/);
    expect(store.profile.hintsSeen.filter((hint) => hint.startsWith('slide'))).toHaveLength(3);
    Object.assign(overlay.querySelector('.hud-notice b')!, { textContent: '' });
    expect(ride(0, true)).toEqual(['', 'Baixada limpa!']);
  });

  it.each(DIFFICULTIES)('never says to brake on %s unless braking within a human reaction dodges the gull', async (difficulty) => {
    await race();
    const notice = overlay.querySelector('.hud-notice b')!;
    let warnings = 0;
    for (const start of [0, 2, 4, 6, 8, 10, 12, 14]) {
      for (const isRunning of [true, false]) {
        for (let reaction = 0; reaction <= 0.35 * TICK_RATE; reaction++) {
          const { level, state, player } = arenaWith(null, 0, difficulty);
          player.x += start;
          state.sky.passesLeft = 1;
          state.sky.nextAt = 1;
          store.profile.hintsSeen = [];
          notice.textContent = '';
          let sinceWarned = -1;
          const events: SimEvent[] = [];
          while (!events.some(({ type }) => type === 'splat' || type === 'gullMisses' || type === 'gullLeaves')) {
            const isBraking = sinceWarned >= reaction || !isRunning;
            stepMatch(level, state, [isBraking ? STILL : EASTWARDS]);
            events.push(...state.events);
            view.hear([...state.events], state, level);
            if (sinceWarned >= 0 || notice.textContent === 'Sombra con ás? Frea!') sinceWarned += 1;
          }
          if (sinceWarned < 0) continue;
          warnings += 1;
          expect(events, `from ${start}, ${reaction} ticks later`).toContainEqual({ type: 'gullMisses', player: 0 });
        }
      }
    }
    expect(warnings).toBeGreaterThan(21);
  });

  it.each([
    ['pausing', () => key('Escape')],
    ['getting to the results', () => {
      getOut(0, 1800);
      press('.hud-results');
    }],
  ])('cuts the whistle of the gull when %s', async (_, leaveRace) => {
    await race();
    key('KeyQ');
    const [context] = FakeAudioContext.created;
    happen({ type: 'gullFixes', player: 0 });
    expect(context.cut).toBe(0);
    leaveRace();
    expect(context.cut).toBe(1);
  });

  it('starts again in the same maze from the pause', async () => {
    await race();
    key('Escape');
    press('.dialog-actions .secondary', 0);
    await vi.advanceTimersByTimeAsync(5000);
    expect(view.setups[1]).toEqual(view.setups[0]);
  });

  it('gives the keyboard to the race and takes it back when the player is out', async () => {
    await race();
    send(page.window, 'keydown', { code: 'ArrowRight' });
    view.follow(view.state, view.level);
    expect(view.input?.x).toBe(127);
    getOut(0, 1800);
    expect(view.input?.x).toBe(0);
  });

  it('shows the results after the end and keeps the best time', async () => {
    store.profile.settings.items = false;
    await race();
    getOut(0, 1800);
    view.state.over = true;
    happen({ type: 'over' });
    pass(3);
    expect(screen()).toBe('results');
    expect(overlay.querySelector('.results h2')?.textContent).toBe('Saíches de primeiro!');
    expect(overlay.querySelector('.record')?.hidden).toBe(false);
    expect(store.profile.records.easy).toBe(30);
  });

  it('lets the player see the results before the rivals finish, and completes them', async () => {
    await race();
    getOut(0, 1800);
    press('.hud-results');
    expect(screen()).toBe('results');
    expect(overlay.querySelectorAll('.time').map(({ textContent }) => textContent)).toEqual(['0:30.0', 'Correndo', 'Correndo']);
    getOut(1, 1900);
    expect(overlay.querySelectorAll('.time').map(({ textContent }) => textContent)).toEqual(['0:30.0', '0:31.6', 'Correndo']);
  });

  it('leaves without a place or a time whoever is still inside at the end, and says that they did not make it', async () => {
    await race();
    getOut(1, 1800);
    view.state.over = true;
    happen({ type: 'over' });
    pass(3);
    expect(overlay.querySelector('.results h2')?.textContent).toBe('Non chegaches a tempo');
    expect(overlay.querySelectorAll('td.place').map(({ textContent }) => textContent)).toEqual(['1', '·', '·']);
    expect(overlay.querySelectorAll('td.time').map(({ textContent }) => textContent)).toEqual(['0:30.0', 'Non chegou a tempo', 'Non chegou a tempo']);
    expect(store.profile.records.easy).toBeNull();
  });

  it.each([
    { slaps: false, items: false },
    { slaps: false, items: true },
    { slaps: true, items: false },
  ])('keeps no time of either kind for whoever did not make it, with %o', async (rules) => {
    Object.assign(store.profile.settings, rules);
    await race();
    getOut(1, 1800);
    view.state.over = true;
    happen({ type: 'over' });
    pass(3);
    expect(screen()).toBe('results');
    expect(overlay.querySelector('.record')?.hidden).toBe(true);
    expect(store.profile.records.easy).toBeNull();
    expect(store.profile.trickRecords).toEqual({});
  });

  it('goes to the results with Enter once the player is out, without waiting for the others', async () => {
    await race();
    key('Enter');
    expect(screen()).toBe('playing');
    getOut(0, 1800);
    key('Enter');
    expect(screen()).toBe('results');
  });

  it('remembers the time for the others and gives it to the race', async () => {
    expect(store.profile.settings.lastCall).toBe('30');
    press('.card', 1);
    const [, minute] = overlay.querySelectorAll('input').filter(({ name }) => name === 'last-call');
    minute.checked = true;
    send(minute, 'change');
    expect(store.profile.settings.lastCall).toBe('60');
    key('Escape');
    await race();
    expect(view.setups[0].courtesyTicks).toBe(3600);
  });

  it('takes a new maze and round for the rematch, and the same ones for the same maze', async () => {
    await race();
    getOut(0, 1800);
    press('.hud-results');
    press('.trio button', 0);
    await vi.advanceTimersByTimeAsync(5000);
    getOut(0, 1800);
    press('.hud-results');
    press('.results-foot .primary');
    await vi.advanceTimersByTimeAsync(5000);
    const [first, same, rematch] = view.setups;
    expect(same).toEqual(first);
    expect([first.round, rematch.round]).toEqual([0, 1]);
    expect(rematch.seed).not.toBe(first.seed);
  });

  it('does not count a time in a maze that was already known, and says why', async () => {
    store.profile.settings.items = false;
    await race();
    getOut(0, 1800);
    press('.hud-results');
    expect(overlay.querySelector('.results-head .note')?.hidden).toBe(true);
    press('.trio button', 0);
    await vi.advanceTimersByTimeAsync(5000);
    getOut(0, 600);
    press('.hud-results');
    expect(store.profile.records.easy).toBe(30);
    expect(overlay.querySelector('.record')?.hidden).toBe(true);
    expect(overlay.querySelector('.results-head .note')?.hidden).toBe(false);
    press('.results-foot .primary');
    await vi.advanceTimersByTimeAsync(5000);
    getOut(0, 600);
    press('.hud-results');
    expect(store.profile.records.easy).toBe(10);
  });

  it('counts the time of a maze that needed a second try to load', async () => {
    store.profile.settings.items = false;
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    view.failing = new Error('no maze');
    press('.home .primary');
    await vi.advanceTimersByTimeAsync(5000);
    view.failing = null;
    press('.loading .primary');
    await vi.advanceTimersByTimeAsync(5000);
    getOut(0, 1800);
    expect(store.profile.records.easy).toBe(30);
    complaint.mockRestore();
  });

  it('counts the time when a known maze fails and another takes its place, and not when that one is repeated', async () => {
    store.profile.settings.items = false;
    const complaint = vi.spyOn(console, 'error').mockImplementation(() => {});
    const repeat = async (): Promise<void> => {
      press('.hud-results');
      press('.trio button', 0);
      await vi.advanceTimersByTimeAsync(5000);
    };
    await race();
    getOut(0, 1800);
    view.failing = new Error('no maze');
    await repeat();
    view.failing = null;
    press('.loading .primary');
    await vi.advanceTimersByTimeAsync(5000);
    getOut(0, 1200);
    expect(store.profile.records.easy).toBe(20);
    await repeat();
    getOut(0, 600);
    expect(view.setups[3]).toEqual(view.setups[2]);
    expect(store.profile.records.easy).toBe(20);
    complaint.mockRestore();
  });

  it('offers the random place, Porto Marchar and Redes, and an old profile starts in Porto Marchar', () => {
    press('.card', 1);
    const places = overlay.querySelectorAll('input[name="map"]');
    expect(places.map((place) => place.getAttribute('value'))).toEqual(['random', ...PLAYABLE_MAPS]);
    expect(places.find(({ checked }) => checked)?.getAttribute('value')).toBe('porto');
  });

  it('introduces while it loads the neighbours of Redes as they look there', () => {
    store.profile.settings.map = 'redes';
    press('.home .primary');
    const names = overlay.querySelectorAll('.loading .cast li').map(({ textContent }) => textContent);
    expect(names).toEqual(expect.arrayContaining(['Don Evaristo', 'A pintura fresca', 'O pintor']));
    expect(names).not.toContain('O xabaril turista');
  });

  it('goes from the results to choose another race', async () => {
    await race();
    getOut(0, 1800);
    press('.hud-results');
    press('.trio button', 1);
    expect(screen()).toBe('race');
    key('Escape');
    expect(screen()).toBe('home');
  });

  it('plays the whole way with a gamepad', async () => {
    const pad = fakePad();
    page.gamepads = [pad];
    const tap = (button: number): void => {
      pad.hold(button);
      pass(0.05);
      pad.hold(button, false);
      pass(0.05);
    };
    pass(0.1);
    tap(0);
    expect(screen()).toBe('loading');
    await vi.advanceTimersByTimeAsync(5000);
    view.state.tick = 1;
    pad.axes[0] = 1;
    view.follow(view.state, view.level);
    expect(view.input?.x).toBe(127);
    pad.axes[0] = 0;
    tap(9);
    expect(screen()).toBe('pause');
    tap(1);
    expect(screen()).toBe('playing');
    getOut(0, 1800);
    tap(0);
    expect(screen()).toBe('results');
    pass(1);
    tap(0);
    expect(screen()).toBe('loading');
  });

  it('pauses and offers to recover when the graphics are lost', async () => {
    await race();
    send(canvas, 'webglcontextlost');
    expect(screen()).toBe('lost');
    press('.dialog .primary');
    expect(location.reload).toHaveBeenCalledOnce();
  });

  it('goes on when it hears about something it does not know', async () => {
    await race();
    expect(() => happen({ type: 'eclipse', player: 0 } as unknown as SimEvent)).not.toThrow();
    stepMatch(view.level, view.state, view.state.players.map(() => ({ x: 0, z: 0, jump: false, act: false, item: false })));
    expect(() => view.follow(view.state, view.level)).not.toThrow();
  });

  const toggle = (name: string): void => {
    const input = overlay.querySelector(`input[name="${name}"]`)!;
    input.checked = !input.checked;
    send(input, 'change');
  };
  const isShown = (selector: string): boolean => overlay.querySelector(selector)?.hidden === false;

  it('races with items and without slaps unless told otherwise in the settings', async () => {
    await race();
    key('Escape');
    press('.pause .dialog-actions button', 4);
    expect(overlay.querySelector('.settings [role="status"]')?.hidden).toBe(false);
    toggle('slaps');
    toggle('items');
    key('Escape');
    press('.pause .dialog-actions button', 0);
    expect(view.setups.map(({ rules }) => rules)).toEqual([{ slaps: false, items: true }]);
    getOut(0, 1800);
    press('.hud-results');
    press('.results-foot .primary');
    await vi.advanceTimersByTimeAsync(5000);
    expect(view.setups[1].rules).toEqual({ slaps: true, items: false });
  });

  it('says that a change waits for the next race only while there is one, and that there are slaps before it', () => {
    press('.home .pair button', 1);
    expect(overlay.querySelector('.settings [role="status"]')?.hidden).toBe(true);
    toggle('slaps');
    key('Escape');
    expect(isShown('.with-slaps')).toBe(true);
    toggle('slaps');
    expect(isShown('.with-slaps')).toBe(false);
  });

  it('shows what is at the fair while loading, and what it does in the pause, but not without items', async () => {
    store.takeRound('easy');
    press('.home .primary');
    const wares = [...fairOf(view.setups[0])];
    expect(wares.length).toBeGreaterThan(0);
    const names = (selector: string): string[] => overlay.querySelectorAll(`${selector} li b`).map(({ textContent }) => textContent);
    expect(isShown('.loading .fair')).toBe(true);
    expect(names('.loading .fair')).toEqual(wares.map((id) => MESSAGES.gl[id]));
    await vi.advanceTimersByTimeAsync(5000);
    key('Escape');
    expect(names('.pause .fair')).toEqual(wares.map((id) => MESSAGES.gl[id]));
    press('.pause .dialog-actions button', 2);
    store.profile.settings.items = false;
    press('.home .primary');
    expect(isShown('.loading .fair')).toBe(false);
    expect(isShown('.pause .fair')).toBe(false);
  });

  it('keeps the times with items or slaps apart from the others, and shows the ones that count', async () => {
    store.addTime('easy', 20);
    await race();
    getOut(0, 1800);
    expect(store.profile.records.easy).toBe(20);
    expect(store.profile.trickRecords.porto?.easy).toBe(30);
    view.state.over = true;
    happen({ type: 'over' });
    pass(3);
    key('Escape');
    const card = (): string => overlay.querySelectorAll('.card')[1].textContent;
    expect(card()).toContain('0:30.0');
    press('.home .pair button', 1);
    toggle('items');
    key('Escape');
    expect(card()).toContain('0:20.0');
  });

  it('keeps the slap, which is no item, under a heading of its own in the guide', () => {
    const [items, slap] = overlay.querySelectorAll('.guide .fair-help-list');
    expect([items, slap].map((list) => list.querySelector('h3')?.textContent)).toEqual(['Obxectos no camiño', MESSAGES.gl.slapsOption]);
    const names = (list: FakeElement): string[] => list.querySelectorAll('li b').map(({ textContent }) => textContent);
    expect(names(items)).toEqual(ITEM_IDS.map((id) => MESSAGES.gl[id]));
    expect(names(slap)).toEqual(['Lapote']);
  });

  it('teaches the coffee and the slides in the guide, and only claims them for the maps that have them', () => {
    const steps = overlay.querySelectorAll('.guide .step').map(({ textContent }) => textContent);
    const stepOf = (title: string): string | undefined => steps.find((text) => text.includes(title));
    for (const [title, has] of [[MESSAGES.gl.stepCoffee, 'hasTurbos'], [MESSAGES.gl.stepSlide, 'slides']] as const)
      for (const map of MAP_IDS) expect(stepOf(title)?.includes(mapText(map, 'gl').name), `${title} ${map}`).toBe(PLAYABLE_MAPS.includes(map) && Boolean(rulesOf(map)[has]));
    expect(stepOf(MESSAGES.gl.stepCoffee)).toContain('doce segundos');
    expect(TURBOS.againTicks).toBe(12 * TICK_RATE);
  });

  it('says which record is missing, so nobody believes that the usual one is lost, and explains it in the settings', () => {
    store.addTime('easy', 20);
    const home = (): string => overlay.querySelectorAll('.card')[1].textContent;
    const card = (): string | undefined => overlay.querySelector('.race .map-words')?.textContent;
    const choose = (rules: { slaps: boolean; items: boolean }): void => {
      Object.assign(store.profile.settings, rules);
      press('.home .pair button', 1);
      key('Escape');
    };
    for (const rules of [{ slaps: false, items: true }, { slaps: true, items: false }]) {
      choose(rules);
      expect(home()).toContain('Aínda sen marca con falcatruadas');
      press('.home .card', 1);
      expect(card()).toContain('Aínda sen marca con falcatruadas');
      key('Escape');
    }
    choose({ slaps: false, items: false });
    expect(home()).toContain('0:20.0');
    press('.home .card', 1);
    expect(card()).toContain('Mellor marca en Paseo: 0:20.0');
    key('Escape');
    store.addTime('easy', 25, 'porto', true);
    choose({ slaps: false, items: true });
    press('.home .card', 1);
    expect(card()).toContain('Mellor marca con falcatruadas en Paseo: 0:25.0');
    expect(overlay.querySelector('.settings')?.textContent).toContain('Con falcatruadas, a marca gárdase á parte. A de sempre non se perde.');
  });

  it('keeps apart also the times of a race with slaps and no items', async () => {
    store.profile.settings.items = false;
    store.profile.settings.slaps = true;
    await race();
    getOut(0, 1800);
    expect(store.profile.records.easy).toBeNull();
    expect(store.profile.trickRecords.porto?.easy).toBe(30);
  });

  it('keeps the time by the rules the race began with, whatever is changed in the pause', async () => {
    await race();
    key('KeyP');
    press('.dialog-actions .secondary', 3);
    toggle('items');
    expect(store.profile.settings.items).toBe(false);
    key('Escape');
    key('Escape');
    expect(screen()).toBe('playing');
    getOut(0, 1800);
    expect(store.profile.records.easy).toBeNull();
    expect(store.profile.trickRecords.porto?.easy).toBe(30);
  });

  it('explains each item the first time it comes out of a basket, and later only names it', async () => {
    await race();
    const said = (): string | undefined => overlay.querySelector('.hud-notice')?.textContent;
    happen({ type: 'basket', player: 0, basket: 0, item: 'vieira' });
    expect(said()).toBe(MESSAGES.gl.vieira + MESSAGES.gl.vieiraDoes);
    happen({ type: 'basket', player: 0, basket: 1, item: 'vieira' });
    expect(said()).toBe(MESSAGES.gl.vieira);
    happen({ type: 'basket', player: 1, basket: 1, item: 'queimada' });
    expect(said()).toBe(MESSAGES.gl.vieira);
  });

  it.each(['paraugas', 'polbo'] as const)('explains the item %s although the neighbour of the same name was already met', async (item) => {
    store.noteHint(item);
    await race();
    happen({ type: 'basket', player: 0, basket: 0, item });
    expect(overlay.querySelector('.hud-notice')?.textContent).toBe(MESSAGES.gl[item] + MESSAGES.gl[`${item}Does`]);
  });

  it('says once that the hand is full when running over a basket', async () => {
    await race();
    const said = (): string | undefined => overlay.querySelector('.hud-notice b')?.textContent;
    const [player] = view.state.players;
    const [{ cell }] = view.state.tricks!.baskets;
    Object.assign(player, { item: 'queimada', x: centreX(view.level.size, cell), z: centreZ(view.level.size, cell) });
    view.state.tick = 60 * TICK_RATE;
    view.follow(view.state, view.level);
    pass(8);
    view.follow(view.state, view.level);
    expect(store.profile.hintsSeen).toContain('handsFull');
    expect(said()).toBe(MESSAGES.gl.handsFull);
  });

  it('puts the item in the hand on screen with its key and what the use button will do', async () => {
    await race();
    view.state.players[0].item = 'vieira';
    view.follow(view.state, view.level);
    expect(overlay.querySelector('.hud-hand')?.textContent).toBe('Cuncha de vieiraQ');
    expect(overlay.querySelector('.hud-prompt')?.textContent).toBe('ELanzar');
    view.state.players[0].item = null;
    view.follow(view.state, view.level);
    expect(isShown('.hud-hand')).toBe(false);
    expect(isShown('.hud-prompt')).toBe(false);
  });
});
