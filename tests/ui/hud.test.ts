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

  it('keeps the words of Quico while he is heard, and only his', () => {
    hud.say({ text: 'Por aí!', tone: 'plain', isAdvice: true });
    for (let second = 0; second < 5; second += 0.1) {
      show({ adviceHeard: 0 });
      hud.pass(0.1);
    }
    expect(hud.isQuiet).toBe(false);
    show({ adviceHeard: null });
    hud.pass(1);
    expect(hud.isQuiet).toBe(true);
    hud.say({ text: 'Mira ben!', tone: 'good' });
    show({ adviceHeard: 0 });
    hud.pass(3);
    expect(hud.isQuiet).toBe(true);
  });
});
