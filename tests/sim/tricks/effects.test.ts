import { describe, expect, it } from 'vitest';
import { isExposed, shieldLeft } from '../../../src/sim/setbacks';
import { paceOf } from '../../../src/sim/neighbours';
import { grant } from '../../../src/sim/tricks/effects';
import { EFFECTS } from '../../../src/sim/tricks/tables';
import { EFFECT_IDS, type EffectId } from '../../../src/sim/tricks/types';
import { BOOST, PLAYER } from '../../../src/sim/tuning';
import type { SimEvent } from '../../../src/sim/types';
import { EASTWARDS, STILL, WESTWARDS } from '../../support/arena';
import { trickArena } from '../../support/trickArena';

const FASTER = EFFECT_IDS.filter((id) => EFFECTS[id].pace > 1);
const SLOWER = EFFECT_IDS.filter((id) => EFFECTS[id].pace < 1);
const HELPLESS = EFFECT_IDS.filter((id) => EFFECTS[id].isHelpless);

function endsOf(events: readonly SimEvent[], effect: EffectId): number {
  return events.filter((event) => event.type === 'effectEnds' && event.effect === effect).length;
}

describe('an effect', () => {
  it.each(EFFECT_IDS)('of %s lasts exactly what its table says and ends with one event', (effect) => {
    const { state, run } = trickArena(1);
    grant(state.players[0], effect);
    expect(endsOf(run([STILL], EFFECTS[effect].ticks - 1), effect)).toBe(0);
    expect(state.players[0].effects[effect]).toBe(1);
    expect(endsOf(run([STILL], 1), effect)).toBe(1);
    expect(state.players[0].effects[effect]).toBe(0);
  });

  it('never adds up with another hurry: the biggest one counts, and never above one and a half', () => {
    const { level, state } = trickArena(1);
    const [player] = state.players;
    player.hasteTicks = BOOST.hasteTicks;
    for (const effect of FASTER) {
      grant(player, effect);
      expect(paceOf(level, player), effect).toBe(EFFECTS[effect].pace);
      player.effects[effect] = 0;
    }
    for (const effect of FASTER) player.effects[effect] = 10;
    expect(paceOf(level, player)).toBe(1.5);
    expect(Math.max(...EFFECT_IDS.map((id) => EFFECTS[id].pace))).toBe(1.5);
    for (const effect of FASTER) player.effects[effect] = 0;
    expect(paceOf(level, player)).toBe(BOOST.hastePace);
  });

  it('slows down by the heaviest one only, and brakes a hurry too', () => {
    const { level, state } = trickArena(1);
    const [player] = state.players;
    for (const effect of SLOWER) {
      player.effects[effect] = 10;
      expect(paceOf(level, player), effect).toBeLessThanOrEqual(EFFECTS[effect].pace);
    }
    expect(paceOf(level, player)).toBe(Math.min(...SLOWER.map((id) => EFFECTS[id].pace)));
    player.effects.rush = 10;
    expect(paceOf(level, player)).toBeCloseTo(EFFECTS.rush.pace * 0.6);
  });

  it('takes the place of another of its kind, except the umbrella, which goes with any', () => {
    const [player] = trickArena(1).state.players;
    grant(player, 'umbrella');
    grant(player, 'garlic');
    grant(player, 'herbs');
    grant(player, 'slapped');
    expect(EFFECT_IDS.filter((id) => player.effects[id] > 0)).toEqual(['umbrella', 'herbs', 'slapped']);
  });

  it('of the flame protects while it lasts, and does not shorten another shield', () => {
    const [player] = trickArena(1).state.players;
    grant(player, 'flame');
    expect(shieldLeft(player)).toBe(180);
    expect(isExposed(player)).toBe(false);
    player.effects.flame = 0;
    expect(isExposed(player)).toBe(true);
    player.shieldTicks = 500;
    grant(player, 'flame');
    expect(shieldLeft(player)).toBe(500);
  });

  it.each(HELPLESS)('of %s takes the controls away until it ends', (effect) => {
    const { state, run } = trickArena(1);
    const [player] = state.players;
    grant(player, effect);
    const events = run([{ ...WESTWARDS, jump: true, act: true, item: true }], EFFECTS[effect].ticks);
    expect(events.map(({ type }) => type)).toEqual(['effectEnds']);
    expect(player.vx).toBe(0);
    run([STILL], 1);
    run([WESTWARDS], 1);
    expect(player.vx).toBeLessThan(0);
  });

  it('with a poor grip starts and brakes that much more slowly', () => {
    const ticksToStop = (grip: EffectId | null): number => {
      const { state, run } = trickArena(1);
      const [player] = state.players;
      run([EASTWARDS], 12);
      expect(player.vx).toBeCloseTo(PLAYER.speed);
      if (grip) grant(player, grip);
      let ticks = 0;
      for (; player.vx > 0 && ticks < 100; ticks++) run([STILL], 1);
      return ticks;
    };
    expect(ticksToStop('drizzled')).toBeCloseTo(ticksToStop(null) * 3, -1);
    expect(ticksToStop('drizzled')).toBeGreaterThan(ticksToStop(null) * 2);
  });

  it('keeps wearing off while the player falls or is stunned', () => {
    const { state, run } = trickArena(1);
    const [player] = state.players;
    grant(player, 'garlic');
    player.guardTicks = 50;
    Object.assign(player, { mode: 'stunned', modeTicks: 100 });
    run([STILL], 30);
    expect(player.effects.garlic).toBe(EFFECTS.garlic.ticks - 30);
    expect(player.guardTicks).toBe(20);
  });
});
