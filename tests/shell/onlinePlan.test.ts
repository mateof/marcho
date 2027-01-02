import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/characters/people';
import { MESSAGES } from '../../src/i18n/messages';
import type { Mate } from '../../src/net/OnlineRoom';
import { HIGHEST_ROUND, type OnlineOptions, readRace } from '../../src/net/shared';
import { machinesFor, namesOf, planRace, roundAfter } from '../../src/shell/onlinePlan';
import { endingText, phraseIn, problemText } from '../../src/shell/onlineTexts';

const options: OnlineOptions = { map: 'redes', difficulty: 'hard', lastCall: '60', slaps: true, items: false, machines: '2' };

function mate(seat: number, name = 'Maruxa', rest: Partial<Mate> = {}): Mate {
  const mine = { character: 'maruxa', outfit: PEOPLE.maruxa.outfit, name, isReady: false, loaded: null, left: null } as const;
  return { id: `p${seat}`, seat, role: seat === 0 ? 'owner' : 'guest', online: true, isMe: false, isHost: seat === 0, mine, ...rest };
}

describe('the race of a room', () => {
  it('tells apart equal names, within twelve letters', () => {
    const names = namesOf([mate(0), mate(1, 'maruxa'), mate(2, 'Abcdefghijkl'), mate(3, 'Abcdefghijkl')]);
    expect([...names.values()]).toEqual(['Maruxa', 'maruxa 2', 'Abcdefghijkl', 'Abcdefghij 2']);
  });

  it('seats whoever is there and then the machines, with characters that nobody wears', () => {
    const race = planRace([mate(0), mate(1, 'Brais', { online: false }), mate(2, 'Noa'), mate(3, '', { mine: null })], options, 7, 3, null);
    expect(race.seats.map(({ room }) => room)).toEqual([0, 2, null, null]);
    expect(race.seats.map(({ skill }) => skill)).toEqual([null, null, 'hard', 'hard']);
    expect(new Set(race.seats.slice(1).map(({ character }) => character)).size).toBe(3);
    expect(race).toMatchObject({ map: 'redes', seed: 7, round: 3, courtesyTicks: 3600, rules: { slaps: true, items: false } });
  });

  it('counts the rounds from zero again after the highest one', () => {
    expect([0, HIGHEST_ROUND - 1, HIGHEST_ROUND].map(roundAfter)).toEqual([1, HIGHEST_ROUND, 0]);
    expect(readRace(planRace([mate(0), mate(1)], options, 7, roundAfter(HIGHEST_ROUND), null))?.round).toBe(0);
  });

  it('gives the place of a machine to whoever comes in', () => {
    expect([1, 2, 3, 4].map((people) => machinesFor(options, people))).toEqual([2, 2, 1, 0]);
  });
});

describe('what goes wrong in a room', () => {
  const CODES = ['permission', 'no_room', 'full', 'blocked', 'offline', 'busy', 'too_many_rooms', 'share_url', 'home_only', 'too_large', 'owner_only', 'invalid', 'unavailable'];
  const REASONS = ['closed', 'kicked', 'replaced', 'owner_away', 'idle', 'expired', 'permission', 'restart', 'gone'];

  it.each(['gl', 'es', 'en'] as const)('has its own words for each case, in %s', (language) => {
    const messages = MESSAGES[language];
    expect(new Set(CODES.map((code) => messages[problemText(code)])).size).toBe(CODES.length);
    expect(new Set(REASONS.map((reason) => messages[endingText(reason)])).size).toBe(REASONS.length);
  });

  it('has words for what it does not know', () => {
    expect(problemText('something_new')).toBe('onlineUnavailable');
    expect(endingText('something_new')).toBe('roomClosed');
  });

  it('only takes the phrases it has', () => {
    expect([{ phrase: 0 }, { phrase: 3 }, { phrase: 4 }, { phrase: '1' }, { phrase: 1.5 }, null, 'hello'].map(phraseIn)).toEqual([0, 3, null, null, null, null, null]);
  });
});
