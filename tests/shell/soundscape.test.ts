import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GameAudio } from '../../src/audio/GameAudio';
import { call, warn } from '../../src/audio/kindSounds';
import { Soundscape } from '../../src/shell/Soundscape';
import { HAZARD_VARIANTS } from '../../src/sim/hazards';
import { createMatch } from '../../src/sim/match';
import { generateLevel } from '../../src/sim/maze/generate';
import { landsAfter } from '../../src/sim/gulls';
import { PIPER, TICK_RATE } from '../../src/sim/tuning';
import type { Hazard, Level, MatchState } from '../../src/sim/types';
import { installFakeAudio } from '../support/fakeAudio';

vi.mock('../../src/audio/kindSounds', () => ({ warn: vi.fn(), call: vi.fn() }));

const base = generateLevel('normal', 3);
const heard = vi.mocked(warn);

function comingFrom(distance: number): { level: Level; state: MatchState; move: (distance: number, isActive?: boolean) => void } {
  const parade: Hazard = { ...base.hazards[0], kind: 'peliqueiro', variant: 'parade', offset: 0, track: base.exits[0].path.slice(0, 6) };
  const level = { ...base, hazards: [parade] };
  const state = createMatch(level, { players: 1, round: 0 });
  state.tick = 1;
  const { x, z } = state.players[0];
  const move = (gap: number, isActive = true): void => {
    state.movers = [{ hazard: 0, x: x + gap, z, facingX: -1, facingZ: 0, isActive }];
  };
  move(distance);
  return { level, state, move };
}

describe('Soundscape', () => {
  let sound: Soundscape;

  beforeEach(() => {
    installFakeAudio();
    heard.mockClear();
    sound = new Soundscape(new GameAudio());
    sound.begin();
  });

  it('calls a traveller from as far as its mark at the edge, and louder as it comes', () => {
    const { level, state, move } = comingFrom(30);
    for (let distance = 30; distance > 2; distance -= 0.1) {
      move(distance);
      state.tick += 1;
      sound.follow(state, level);
    }
    const volumes = heard.mock.calls.map(([, , volume]) => volume);
    expect(volumes.length).toBeGreaterThan(4);
    expect(volumes).toEqual([...volumes].sort((a, b) => a - b));
    expect(volumes[0]).toBeGreaterThan(0.1);
    expect(volumes.at(-1)).toBeGreaterThan(0.7);
  });

  it('calls a traveller once when it sets off and not again while it goes away', () => {
    const { level, state, move } = comingFrom(6);
    move(6, false);
    state.tick = HAZARD_VARIANTS.parade.period - HAZARD_VARIANTS.parade.warnTicks;
    sound.hear({ type: 'moverWarns', hazard: 0 }, level);
    for (let tick = 0; tick < 60; tick++) sound.follow(state, level);
    expect(heard).toHaveBeenCalledOnce();
    for (let distance = 6; distance < 25; distance += 0.1) {
      move(distance);
      state.tick += 1;
      sound.follow(state, level);
    }
    expect(heard).toHaveBeenCalledOnce();
  });

  it('says nothing of a traveller that waits at the start of its route', () => {
    const { level, state, move } = comingFrom(3);
    move(3, false);
    state.tick = 700;
    sound.follow(state, level);
    expect(heard).not.toHaveBeenCalled();
  });

  it('laughs from the side the gull comes from, once each pass, and whistles until it lands', () => {
    const { level, state } = comingFrom(90);
    const audio = new GameAudio();
    const tone = vi.spyOn(audio, 'tone');
    sound = new Soundscape(audio);
    sound.begin();
    const pans = [2, 1].map((passesLeft) => {
      state.sky.passesLeft = passesLeft;
      state.gulls[0].phase = 'following';
      tone.mockClear();
      sound.follow(state, level);
      const calls = tone.mock.calls.length;
      expect(calls).toBeGreaterThan(0);
      sound.follow(state, level);
      expect(tone).toHaveBeenCalledTimes(calls);
      state.gulls[0].phase = 'away';
      sound.follow(state, level);
      return tone.mock.calls[0][0].pan ?? 0;
    });
    expect(Math.sign(pans[0])).toBe(-Math.sign(pans[1]));
    tone.mockClear();
    sound.hear({ type: 'gullFixes', player: 1 }, level);
    expect(tone).not.toHaveBeenCalled();
    sound.hear({ type: 'gullFixes', player: 0 }, level);
    const [{ from, to = from, length }] = tone.mock.calls[0];
    expect(to).toBeLessThan(from);
    expect(length).toBeCloseTo(landsAfter(level) / TICK_RATE);
  });

  it.each([['redes', 'evaristo'], ['castros', 'guerreiro'], ['vigo', 'sebesaurio'], ['santiago', 'xabaril'], ['porto', 'xabaril']] as const)('calls the chaser of %s with the voice of %s', (map, voice) => {
    vi.mocked(call).mockClear();
    sound.hear({ type: 'chaserWakes', player: 0 }, { ...base, map, chaser: 'xabaril' });
    expect(vi.mocked(call).mock.calls.map(([who]) => who)).toEqual([voice]);
  });

  it('laughs again in the race that starts with the gull of the last one still coming', () => {
    const { level, state } = comingFrom(90);
    const audio = new GameAudio();
    const tone = vi.spyOn(audio, 'tone');
    sound = new Soundscape(audio);
    sound.begin();
    state.gulls[0].phase = 'following';
    sound.follow(state, level);
    tone.mockClear();
    sound.begin();
    sound.follow(state, level);
    expect(tone).toHaveBeenCalled();
  });

  it('stops whistling when its own gull gives up, and not when that of a rival does', () => {
    const { level } = comingFrom(90);
    const audio = new GameAudio();
    const tone = vi.spyOn(audio, 'tone');
    sound = new Soundscape(audio);
    sound.hear({ type: 'gullFixes', player: 0 }, level);
    const { until } = tone.mock.calls[0][0];
    sound.hear({ type: 'gullLeaves', player: 1 }, level);
    expect(until?.aborted).toBe(false);
    sound.hear({ type: 'gullLeaves', player: 0 }, level);
    expect(until?.aborted).toBe(true);
  });

  it('plays the bagpipes note by note, so that they stop with the race', () => {
    const { level, state, move } = comingFrom(90);
    move(90, false);
    const audio = new GameAudio();
    const tone = vi.spyOn(audio, 'tone');
    sound = new Soundscape(audio);
    sound.begin();
    state.truces = [{ helper: 0, x: 0, z: 0, radius: 10, endsAt: state.tick + PIPER.truceTicks }];
    sound.hear({ type: 'truceStarts', player: 0, helper: 0 }, level);
    sound.follow(state, level);
    sound.follow(state, level);
    const first = tone.mock.calls.length;
    expect(first).toBeGreaterThan(0);
    expect(tone.mock.calls.every(([{ length }]) => length < 1)).toBe(true);
    state.tick += 10;
    sound.follow(state, level);
    expect(tone.mock.calls.length).toBeGreaterThan(first);
  });
});
