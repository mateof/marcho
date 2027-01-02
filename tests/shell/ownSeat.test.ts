import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from '../../src/audio/GameAudio';
import type { MatchSetup } from '../../src/game/contract';
import { Commentary } from '../../src/shell/Commentary';
import { isDodgedByBraking } from '../../src/shell/neighbourhood';
import { Shell } from '../../src/shell/Shell';
import { Soundscape } from '../../src/shell/Soundscape';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { ITEM_IDS } from '../../src/sim/tricks/types';
import type { SimEvent } from '../../src/sim/types';
import { ProfileStore } from '../../src/storage/profile';
import { seatStyle } from '../../src/ui/seats';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage, send } from '../support/fakeDom';
import { FakeView } from '../support/fakeView';

const NAMES = ['Brais', 'Uxía', 'Antía', 'Roi'];
const seated = vi.hoisted(() => ({ own: 0 }));

vi.mock('../../src/shell/plan', async (original) => ({
  ...(await original<typeof import('../../src/shell/plan')>()),
  planMatch: (): MatchSetup => ({
    map: 'porto',
    difficulty: 'easy',
    seed: 1,
    round: 0,
    rules: { slaps: true, items: true },
    own: seated.own,
    seats: ['maruxa', 'suso', 'pura', 'anxo'].map((character, seat) => ({ character, name: NAMES[seat], skill: null })),
  }),
}));

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));

describe.each([0, 2])('the screens seen from seat %i', (own) => {
  const other = 1;
  let page: FakePage;
  let view: FakeView;
  let overlay: FakeElement;
  const happen = (...events: SimEvent[]): void => {
    view.hear(events, view.state, view.level);
    view.follow(view.state, view.level);
  };
  const texts = (selector: string): string[] => overlay.querySelectorAll(selector).map(({ textContent }) => textContent);

  beforeEach(async () => {
    vi.useFakeTimers();
    seated.own = own;
    page = installFakePage();
    installFakeAudio();
    vi.stubGlobal('requestAnimationFrame', () => 0);
    vi.stubGlobal('cancelAnimationFrame', () => {});
    view = new FakeView();
    overlay = new FakeElement('div');
    page.document.body.append(overlay);
    const store = new ProfileStore('gl', { getItem: () => JSON.stringify({ hintsSeen: ITEM_IDS }), setItem: () => {} });
    new Shell(view, new FakeElement('canvas') as unknown as HTMLCanvasElement, overlay as unknown as HTMLElement, store).start();
    overlay.querySelector('.home .primary')!.click();
    await vi.advanceTimersByTimeAsync(5000);
    view.state.tick = 600;
    happen();
  });

  it('leaves out of the row of faces only its own, and every seat keeps its colour', () => {
    const seats = overlay.querySelectorAll('.hud-seat');
    expect(seats.map(({ classes }) => classes.has('own'))).toEqual(NAMES.map((_, seat) => seat === own));
    expect(seats.map(({ styles }) => styles.get('--seat'))).toEqual(NAMES.map((_, seat) => seatStyle(seat).color));
    expect(texts('.hud-seat .unseen').map((text) => text.split(':')[0])).toEqual(NAMES.map((name, seat) => (seat === own ? 'Ti' : name)));
  });

  it('shows what its own player carries and what bites it, not what happens to the others', () => {
    const hand = overlay.querySelector('.hud-hand')!;
    const bite = overlay.querySelector('.hud-bite')!;
    Object.assign(view.state.players[other], { item: 'allo', bittenTicks: 90 });
    happen();
    expect([hand.hidden, bite.hidden]).toEqual([true, true]);
    Object.assign(view.state.players[own], { item: 'allo', bittenTicks: 90 });
    happen();
    expect([hand.hidden, bite.hidden]).toEqual([false, false]);
  });

  it('keeps the thumb runner and the controls with its own player until it is out', () => {
    send(page.window, 'keydown', { code: 'ArrowRight' });
    view.state.players[other].mode = 'out';
    happen();
    expect(view.input?.x).toBe(127);
    view.state.players[own].mode = 'out';
    happen();
    expect(view.input?.x).toBe(0);
    expect(overlay.querySelector('.hud-finished')!.hidden).toBe(false);
  });

  it('tells its own blows as its own, and names the others', () => {
    happen({ type: 'trick', player: other, trick: 'vieira', by: own });
    expect(texts('.hud-notice')).toEqual(['Acertaches!Uxía · Cuncha de vieira']);
    happen({ type: 'trick', player: own, trick: 'slap', by: other });
    expect(texts('.hud-notice')).toEqual(['Lapote!Uxía']);
  });

  it('gives it the first place in the results when it is the first one out', () => {
    Object.assign(view.state.players[own], { mode: 'out', exit: 0, finishedAt: 600 });
    happen({ type: 'finish', player: own, exit: 0 });
    overlay.querySelector('.hud-results')!.click();
    expect(overlay.querySelector('.results')!.dataset.outcome).toBe('first');
    expect(texts('tr.own th')).toEqual([`${NAMES[own]} (ti)`]);
  });

  it('does not take the exit of another for its own', () => {
    Object.assign(view.state.players[other], { mode: 'out', exit: 0, finishedAt: 600 });
    happen({ type: 'finish', player: other, exit: 0 });
    expect(texts('.hud-notice b')[0]).toContain('Uxía');
    expect(overlay.querySelector('.hud-finished')!.hidden).toBe(true);
  });

  it('takes the seat to the comments and to the sounds', () => {
    const begun = [vi.spyOn(Commentary.prototype, 'begin'), vi.spyOn(Soundscape.prototype, 'begin')];
    overlay.querySelector('.hud-pause')!.click();
    overlay.querySelectorAll('.pause button').find(({ textContent }) => textContent === 'Empezar de novo')!.click();
    return vi.advanceTimersByTimeAsync(5000).then(() => {
      for (const begin of begun) {
        expect(begin).toHaveBeenLastCalledWith(own);
        begin.mockRestore();
      }
    });
  });
});

describe.each([0, 2])('what is heard and said from seat %i', (own) => {
  const level = generateLevel('normal', 3);

  it('plays the music of the chase, and the whistle of the gull, only when they come for its own player', () => {
    installFakeAudio();
    const audio = new GameAudio();
    const mood = vi.spyOn(audio, 'setMood');
    const tone = vi.spyOn(audio, 'tone');
    const sound = new Soundscape(audio);
    sound.begin(own);
    const state = createMatch(level, { players: 4 });
    state.tick = 600;
    Object.assign(state.chaser, { mode: 'chasing', target: 1 });
    sound.follow(state, level);
    expect(mood).toHaveBeenLastCalledWith('race');
    state.chaser.target = own;
    sound.follow(state, level);
    expect(mood).toHaveBeenLastCalledWith('chase');
    tone.mockClear();
    sound.hear({ type: 'gullFixes', player: 1 }, level);
    expect(tone).not.toHaveBeenCalled();
    sound.hear({ type: 'gullFixes', player: own }, level);
    expect(tone).toHaveBeenCalled();
  });

  it('measures the close shave from its own player', () => {
    const commentary = new Commentary('gl', (seat) => NAMES[seat]);
    commentary.begin(own);
    const state = createMatch(level, { players: 4 });
    for (const gull of state.gulls) Object.assign(gull, { x: 50, z: 50 });
    expect(commentary.read({ type: 'gullMisses', player: own }, state, level)).toBeNull();
    const { x, z } = state.players[own];
    Object.assign(state.gulls[own], { x, z });
    expect(commentary.read({ type: 'gullMisses', player: own }, state, level)?.text).toBe('Por un pelo!');
    expect(isDodgedByBraking(state, own)).toBe(false);
    expect(isDodgedByBraking(state, 1)).toBe(true);
  });
});
