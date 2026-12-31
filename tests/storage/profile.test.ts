import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/characters/people';
import { type KeyValueStore, parseProfile, ProfileStore } from '../../src/storage/profile';

function memoryStore(): KeyValueStore {
  const values = new Map<string, string>();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) };
}

const blockedStore: KeyValueStore = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('profile', () => {
  it('remembers the character, the clothes, the settings and the times', () => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    first.profile.character = 'suso';
    first.profile.outfits.suso = { ...first.profile.outfits.suso, head: 'witch' };
    first.profile.settings.language = 'en';
    first.addTime('hard', 71.5);
    const second = new ProfileStore('gl', store);
    expect(second.profile).toEqual(first.profile);
    expect(second.profile.records).toEqual({ easy: null, normal: null, hard: 71.5 });
  });

  it('keeps only better times and says when there is a new one', () => {
    const profile = new ProfileStore('es', memoryStore());
    expect(profile.addTime('easy', 90)).toBe(true);
    expect(profile.addTime('easy', 95)).toBe(false);
    expect(profile.addTime('easy', 80)).toBe(true);
    expect(profile.profile.records.easy).toBe(80);
  });

  it('counts the rounds of each difficulty on its own, also between visits', () => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    expect([first.takeRound('easy'), first.takeRound('easy'), first.takeRound('hard')]).toEqual([0, 1, 0]);
    expect(new ProfileStore('gl', store).takeRound('easy')).toBe(2);
  });

  it.each([
    ['blocked', blockedStore],
    ['missing', null],
  ])('works for the session when storage is %s', (_, store) => {
    const profile = new ProfileStore('gl', store);
    expect(profile.save()).toBe(false);
    expect(profile.addTime('normal', 100)).toBe(true);
    expect([profile.takeRound('easy'), profile.takeRound('easy')]).toEqual([0, 1]);
    expect(profile.noteHint('polbo')).toBe(true);
    expect(profile.noteHint('polbo')).toBe(false);
  });

  it.each(['', '{', 'null', '[]', '7', '{"settings":3,"records":"x","outfits":[],"hintsSeen":4}'])('falls back to defaults on %j', (text) => {
    expect(parseProfile(text, 'es')).toEqual(parseProfile(null, 'es'));
  });

  it('drops only the values it does not understand', () => {
    const { settings, character, outfits, rounds } = parseProfile(
      JSON.stringify({
        settings: { language: 'xx', difficulty: 'hard', effects: 9, hands: 'two' },
        character: 'nobody',
        outfits: { maruxa: { head: 'crown', body: 'witch' } },
        rounds: { easy: -1, hard: 4 },
      }),
      'gl',
    );
    expect(settings).toEqual({ ...parseProfile(null, 'gl').settings, difficulty: 'hard', hands: 'two' });
    expect(character).toBe('maruxa');
    expect(outfits.maruxa).toEqual({ ...PEOPLE.maruxa.outfit, body: 'witch' });
    expect(rounds).toEqual({ easy: 0, normal: 0, hard: 4 });
  });

  it('remembers how each gamepad was set up, whatever its name', () => {
    const store = memoryStore();
    new ProfileStore('gl', store).saveBindings('__proto__', { jump: { kind: 'button', index: 1 } });
    expect(new ProfileStore('gl', store).bindingsFor('__proto__')).toEqual({ jump: { kind: 'button', index: 1 } });
    expect(new ProfileStore('gl', store).bindingsFor('another')).toBeNull();
  });
});
