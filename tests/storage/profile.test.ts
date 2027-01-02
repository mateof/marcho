import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/characters/people';
import { ITEM_IDS } from '../../src/sim/tricks/types';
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

  it('keeps the times of each map apart, and those of the first one where they always were', () => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    first.addTime('normal', 72);
    expect(first.addTime('normal', 95, 'redes')).toBe(true);
    expect(first.addTime('normal', 99, 'redes')).toBe(false);
    expect(first.addTime('easy', 40, 'vigo')).toBe(true);
    const second = new ProfileStore('gl', store);
    expect(second.profile.records).toEqual({ easy: null, normal: 72, hard: null });
    expect(second.profile.mapRecords).toEqual({ redes: { easy: null, normal: 95, hard: null }, vigo: { easy: 40, normal: null, hard: null } });
    expect([second.bestTime('normal'), second.bestTime('normal', 'redes'), second.bestTime('normal', 'corme')]).toEqual([72, 95, null]);
  });

  it('opens a profile from before there were maps with its times in Porto Marchar', () => {
    const old = { settings: { language: 'es', difficulty: 'hard' }, records: { easy: 61.2, normal: null, hard: 88 }, rounds: { easy: 3, normal: 0, hard: 2 } };
    const { settings, records, mapRecords, rounds, mapRounds } = parseProfile(JSON.stringify(old), 'gl');
    expect(settings).toMatchObject({ map: 'porto', language: 'es', difficulty: 'hard' });
    expect({ records, rounds }).toEqual({ records: old.records, rounds: old.rounds });
    expect({ mapRecords, mapRounds }).toEqual({ mapRecords: {}, mapRounds: {} });
  });

  it('keeps the random place as the choice of the player', () => {
    expect(parseProfile(JSON.stringify({ settings: { map: 'random' } }), 'gl').settings.map).toBe('random');
    expect(parseProfile(null, 'gl').settings.map).toBe('porto');
  });

  it('opens in Porto Marchar when the saved map cannot be played, and keeps only the times of the maps that exist', () => {
    const saved = { settings: { map: 'atlantida', difficulty: 'hard' }, records: { easy: 50 }, mapRecords: { corme: { easy: 70 }, atlantida: { easy: 9 } } };
    const { settings, records, mapRecords } = parseProfile(JSON.stringify(saved), 'gl');
    expect(settings).toMatchObject({ map: 'porto', difficulty: 'hard' });
    expect(records.easy).toBe(50);
    expect(mapRecords).toEqual({ corme: { easy: 70, normal: null, hard: null } });
  });

  it('opens in Redes when that was the last map', () => {
    expect(parseProfile(JSON.stringify({ settings: { map: 'redes' } }), 'gl').settings.map).toBe('redes');
  });

  it.each([null, 7, 'x', [], { redes: 'x' }, { redes: { easy: -1, normal: '9', hard: 1e999 } }])('takes no time from the broken map records %j', (mapRecords) => {
    const profile = parseProfile(JSON.stringify({ records: { easy: 50 }, mapRecords }), 'gl');
    expect(profile.records.easy).toBe(50);
    expect(Object.values(profile.mapRecords).flatMap((records) => Object.values(records)).filter((time) => time !== null)).toEqual([]);
  });

  it('counts the rounds of each difficulty on its own, also between visits', () => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    expect([first.takeRound('easy'), first.takeRound('easy'), first.takeRound('hard')]).toEqual([0, 1, 0]);
    expect(new ProfileStore('gl', store).takeRound('easy')).toBe(2);
  });

  it('counts the rounds of each map on its own, and Porto Marchar goes on from the count of an old profile', () => {
    const store = memoryStore();
    store.setItem('marcho:profile', JSON.stringify({ rounds: { easy: 3 } }));
    const first = new ProfileStore('gl', store);
    expect([first.takeRound('easy'), first.takeRound('easy', 'redes'), first.takeRound('easy', 'redes'), first.takeRound('hard', 'redes')]).toEqual([3, 0, 1, 0]);
    const second = new ProfileStore('gl', store);
    expect([second.takeRound('easy'), second.takeRound('easy', 'redes'), second.takeRound('hard', 'redes')]).toEqual([4, 2, 1]);
  });

  it('starts again the rounds of a map that were saved broken', () => {
    expect(parseProfile(JSON.stringify({ mapRounds: { redes: { easy: -1, normal: 'x', hard: 2 }, vigo: 7 } }), 'gl').mapRounds).toEqual({
      vigo: { easy: 0, normal: 0, hard: 0 },
      redes: { easy: 0, normal: 0, hard: 2 },
    });
  });

  it.each(ITEM_IDS)('keeps the hint of the item %s apart from that of a neighbour, also between visits', (id) => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    expect([first.noteHint(id), first.noteItemHint(id), first.noteItemHint(id)]).toEqual([true, true, false]);
    expect(new ProfileStore('gl', store).noteItemHint(id)).toBe(false);
  });

  it('remembers from an old profile every hint that could only be of an item, and who was met', () => {
    const store = memoryStore();
    store.setItem('marcho:profile', JSON.stringify({ hintsSeen: [...ITEM_IDS, 'cans', 'slap'] }));
    const profile = new ProfileStore('gl', store);
    expect(ITEM_IDS.filter((id) => profile.noteItemHint(id))).toEqual(['paraugas', 'polbo']);
    expect(['paraugas', 'polbo', 'cans', 'slap'].filter((id) => profile.noteHint(id))).toEqual([]);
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

  it('keeps the times with tricks apart, also in Porto Marchar', () => {
    const store = memoryStore();
    const first = new ProfileStore('gl', store);
    first.addTime('normal', 72);
    expect(first.addTime('normal', 90, 'porto', true)).toBe(true);
    expect(first.addTime('normal', 95, 'porto', true)).toBe(false);
    first.addTime('easy', 40, 'redes', true);
    const second = new ProfileStore('gl', store);
    expect([second.bestTime('normal'), second.bestTime('normal', 'porto', true)]).toEqual([72, 90]);
    expect([second.bestTime('easy', 'redes'), second.bestTime('easy', 'redes', true)]).toEqual([null, 40]);
  });

  it('opens an old profile with items, without slaps and with its times untouched', () => {
    const { settings, records, trickRecords } = parseProfile(JSON.stringify({ settings: {}, records: { easy: 61 } }), 'gl');
    expect(settings).toMatchObject({ slaps: false, items: true });
    expect(records.easy).toBe(61);
    expect(trickRecords).toEqual({});
    const odd = parseProfile(JSON.stringify({ settings: { slaps: 'yes', items: 0 }, trickRecords: { porto: { easy: -3 }, nowhere: {} } }), 'gl');
    expect(odd.settings).toMatchObject({ slaps: false, items: true });
    expect(odd.trickRecords).toEqual({ porto: { easy: null, normal: null, hard: null } });
  });
});
