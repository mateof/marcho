import { beforeEach, describe, expect, it } from 'vitest';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { Hud } from '../../src/ui/Hud';
import { installFakePage } from '../support/fakeDom';

const level = generateLevel('easy', 1);

describe('Hud', () => {
  let hud: Hud;
  const show = (player: object): void => {
    const state = createMatch(level, { players: 1, round: 0 });
    Object.assign(state.players[0], player);
    hud.update(level, state, [50]);
  };

  beforeEach(() => {
    installFakePage();
    hud = new Hud({ pause: () => {}, skip: () => {}, results: () => {} });
    hud.begin(['Suso']);
    hud.translate('gl');
  });

  it('says how many shouts are left for as long as the dog bites', () => {
    const bite = hud.root.querySelector<HTMLElement>('.hud-bite')!;
    show({});
    expect(bite.hidden).toBe(true);
    const texts = [0, 1, 2].map((shouts) => {
      show({ bittenTicks: 90, shouts });
      return bite.textContent;
    });
    expect(texts).toEqual(['Berra 3 veces!', 'Berra 2 veces!', 'Berra outra vez!']);
    show({ bittenTicks: 0, shouts: 3 });
    expect(bite.hidden).toBe(true);
  });

  it('puts a drop on the face of whoever is stained, for as long as it lasts', () => {
    const isStained = (): boolean => hud.root.querySelector('.hud-seat.stained') !== null;
    show({ stainTicks: 1 });
    expect(isStained()).toBe(true);
    expect(hud.root.querySelector('.hud-seat .unseen')?.textContent).toBe('Ti: Manchado');
    show({ stainTicks: 1, mode: 'stunned' });
    expect(isStained()).toBe(true);
    show({ stainTicks: 0 });
    expect(isStained()).toBe(false);
  });

  it('only reads aloud what already has a bubble in the world', () => {
    hud.say({ text: 'Por aí!', detail: 'Quico →', tone: 'plain', isInBubble: true });
    expect(hud.isQuiet).toBe(true);
    expect(hud.root.querySelector('.hud-notice')?.textContent).toBe('');
    expect(hud.root.querySelector('[role="status"]')?.textContent).toBe('Por aí! Quico →');
  });

  it('keeps an alert on screen when something less urgent happens, until it is over', () => {
    const shown = (): string | null | undefined => hud.root.querySelector('.hud-notice b')?.textContent;
    const relief = { text: 'Por un pelo!', tone: 'good', yieldsToAlerts: true } as const;
    hud.say({ text: 'Corre!', tone: 'alert' });
    hud.say(relief);
    expect(shown()).toBe('Corre!');
    hud.pass(5);
    hud.say(relief);
    expect(shown()).toBe('Por un pelo!');
  });

  describe('with somebody out', () => {
    const clock = (): HTMLElement => hud.root.querySelector<HTMLElement>('.hud-clock')!;
    const spoken = (role: string): string | null | undefined => hud.root.querySelector(`.unseen[role="${role}"]`)?.textContent;
    const lastCall = (ticksLeft: number, mode = 'running'): void => {
      const state = createMatch(level, { players: 2, courtesyTicks: 1800 });
      Object.assign(state, { tick: 5000, endsAt: 5000 + ticksLeft });
      state.players[0].mode = mode as 'running' | 'out';
      state.players[1].mode = 'out';
      hud.update(level, state, [50, 0]);
    };

    it('counts down in the place of the clock, with its name and another look, and stresses the last ten seconds', () => {
      show({});
      expect(clock().matches('.last-call')).toBe(false);
      const seen = [1800, 1741, 1740, 601, 600, 1, 0].map((ticks) => {
        lastCall(ticks);
        return [clock().querySelector('b')?.textContent, clock().matches('.last-call'), clock().matches('.ending')];
      });
      expect(seen).toEqual([['30', true, false], ['30', true, false], ['29', true, false], ['11', true, false], ['10', true, true], ['1', true, true], ['0', true, true]]);
      expect(clock().querySelector('small')?.textContent).toBe('Conta atrás');
      hud.begin(['Suso']);
      show({});
      expect([clock().matches('.last-call'), clock().matches('.ending')]).toEqual([false, false]);
    });

    it('reads aloud the last ten seconds once, and never every second', () => {
      expect(clock().getAttribute('aria-live')).toBe('off');
      const heard: (string | null | undefined)[] = [];
      for (let ticks = 1800; ticks >= 0; ticks -= 10) {
        lastCall(ticks);
        if (spoken('alert')) heard.push(spoken('alert'));
        hud.root.querySelector('.unseen[role="alert"]')!.textContent = '';
      }
      expect(heard).toEqual(['Quedan 10 segundos!']);
      lastCall(700, 'out');
      lastCall(600, 'out');
      expect(spoken('status')).toBe('Quedan 10 segundos!');
    });
  });

  it('leaves the marks around the circle to the world', () => {
    expect(hud.root.querySelector('.edge-mark')).toBeNull();
  });
});
