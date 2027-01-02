import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playOwn } from '../../src/audio/eventSounds';
import { GameAudio, wakeSoundHardware } from '../../src/audio/GameAudio';
import { CHASER_CALLS, KIND_WARNINGS, warn } from '../../src/audio/kindSounds';
import { BARS, type Mood, notesAt, STEPS_IN_BAR, stepSeconds } from '../../src/audio/music';
import type { HissOptions, Instrument, ToneOptions } from '../../src/audio/sounds';
import { NEIGHBOUR_IDS } from '../../src/i18n/neighbours';
import type { SimEvent } from '../../src/sim/types';
import { MECHANICS } from '../../src/sim/hazards';
import { FakeAudioContext, installFakeAudio } from '../support/fakeAudio';

class Recorder implements Instrument {
  readonly played: (ToneOptions | HissOptions)[] = [];
  tone(options: ToneOptions): void {
    this.played.push(options);
  }
  hiss(options: HissOptions): void {
    this.played.push(options);
  }
}

describe('sounds of the neighbours', () => {
  it('give each of the neighbours its own voice, and one to the wave', () => {
    const voices = { ...KIND_WARNINGS, ...CHASER_CALLS };
    const heard = [...NEIGHBOUR_IDS, 'onda'].map((id) => {
      const recorder = new Recorder();
      voices[id]?.(recorder, 1, 0);
      expect(recorder.played.length, id).toBeGreaterThan(0);
      return JSON.stringify(recorder.played);
    });
    expect(new Set(heard).size).toBe(heard.length);
  });

  it('warn of every hazard of the simulation', () => {
    for (const mechanic of Object.keys(MECHANICS)) {
      const recorder = new Recorder();
      warn(mechanic, recorder, 1, 0);
      if (!Object.hasOwn(KIND_WARNINGS, mechanic)) continue;
      expect(recorder.played.length, mechanic).toBeGreaterThan(0);
    }
  });

  it('keep quiet with somebody or something unknown', () => {
    const recorder = new Recorder();
    warn('toString', recorder, 1, 0);
    playOwn('eclipse' as SimEvent['type'], recorder);
    expect(recorder.played).toEqual([]);
  });

  it('tell a fall from a splash and from a landing', () => {
    const heard = (['fall', 'splash', 'land'] as const).map((type) => {
      const recorder = new Recorder();
      playOwn(type, recorder);
      expect(recorder.played.length, type).toBeGreaterThan(1);
      return JSON.stringify(recorder.played);
    });
    expect(new Set(heard).size).toBe(3);
  });

  it('come from the side of the neighbour', () => {
    const recorder = new Recorder();
    warn('centola', recorder, 1, -0.5);
    expect(recorder.played.every(({ pan }) => pan === -0.5)).toBe(true);
  });
});

describe('music', () => {
  const parts = (mood: Mood): Set<string> =>
    new Set(Array.from({ length: BARS * STEPS_IN_BAR }, (_, step) => notesAt(step, mood)).flat().map(({ part }) => part));

  it('adds a layer when chased and another one near the end', () => {
    expect(parts('race').has('chase')).toBe(false);
    expect(parts('chase').has('chase')).toBe(true);
    expect(parts('final').has('bells')).toBe(true);
    expect(parts('silent').size).toBe(0);
  });

  it('hurries up with the danger', () => {
    expect(stepSeconds('chase')).toBeLessThan(stepSeconds('race'));
    expect(stepSeconds('race')).toBeLessThan(stepSeconds('menu'));
  });

  it('repeats without a gap and stays in a range that small speakers play', () => {
    expect(notesAt(0, 'race')).toEqual(notesAt(BARS * STEPS_IN_BAR, 'race'));
    for (let step = 0; step < BARS * STEPS_IN_BAR; step++) {
      for (const { part, pitch } of notesAt(step, 'race')) if (part === 'lead') expect(pitch).toBeGreaterThan(250);
    }
  });
});

describe('GameAudio', () => {
  beforeEach(installFakeAudio);
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('makes no sound until the first gesture', () => {
    const audio = new GameAudio();
    audio.setMood('race');
    audio.update();
    audio.tone({ from: 440, length: 0.1, volume: 0.2 });
    expect(FakeAudioContext.created).toHaveLength(0);
    audio.unlock();
    audio.update();
    expect(FakeAudioContext.created[0].notes).toBeGreaterThan(0);
  });

  it('gets the sound hardware ready before the first gesture, without opening it', () => {
    const enumerateDevices = vi.fn(async () => []);
    vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices } });
    wakeSoundHardware();
    expect(enumerateDevices).toHaveBeenCalledOnce();
    expect(FakeAudioContext.created).toHaveLength(0);
  });

  it('starts all the same where the hardware cannot be woken early', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('navigator', {});
    wakeSoundHardware();
    vi.stubGlobal('navigator', { mediaDevices: { enumerateDevices: () => Promise.reject(new Error('blocked')) } });
    wakeSoundHardware();
    await vi.waitFor(() => expect(warning).toHaveBeenCalledOnce());
    const audio = new GameAudio();
    audio.unlock();
    audio.tone({ from: 440, length: 0.1, volume: 0.2 });
    expect(FakeAudioContext.created[0].notes).toBe(1);
  });

  it('stops everything when muted or away', () => {
    const audio = new GameAudio();
    audio.unlock();
    audio.setLevels(1, 1, true);
    expect(FakeAudioContext.created[0].state).toBe('suspended');
    audio.setLevels(1, 1, false);
    audio.setAway(true);
    expect(FakeAudioContext.created[0].state).toBe('suspended');
    audio.tone({ from: 440, length: 0.1, volume: 0.2 });
    expect(FakeAudioContext.created[0].notes).toBe(0);
  });
});
