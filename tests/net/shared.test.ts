import { describe, expect, it } from 'vitest';
import { PEOPLE } from '../../src/characters/people';
import { readCheck, readResult } from '../../src/net/reports';
import { type Mine, type OnlineOptions, readGone, readMine, readOptions, readRace, readShared } from '../../src/net/shared';
import { readName } from '../../src/storage/names';
import { VERSION } from '../../src/net/version';
import { raceOf } from '../support/fakeRoom';

const mine: Mine = { character: 'suso', outfit: PEOPLE.suso.outfit, name: 'Uxía', isReady: true, loaded: 7, left: 5 };
const options: OnlineOptions = { map: 'random', difficulty: 'hard', lastCall: '60', slaps: true, items: false, machines: '2' };
const race = raceOf({ map: 'corme', difficulty: 'normal', seed: 12 }, 3, 1);
const overTheWire = (value: unknown): unknown => JSON.parse(JSON.stringify(value));

describe('what a room shares', () => {
  it('arrives as it left', () => {
    expect(readMine(overTheWire(mine))).toEqual(mine);
    expect(readRace(overTheWire(race))).toEqual(race);
    expect(readShared(overTheWire({ version: VERSION, options, race }))).toEqual({ version: VERSION, options, race });
    expect(readShared(overTheWire({ version: VERSION, options, race: null }))?.race).toBeNull();
  });

  it('carries a version that changes with the code of the race', () => {
    expect(VERSION).toMatch(/^[0-9a-f]{12}$/);
  });

  it('fits in a message of the room', () => {
    expect(JSON.stringify({ t: 'shared', data: { version: VERSION, options, race } }).length).toBeLessThan(4096);
    expect(JSON.stringify(mine).length).toBeLessThan(1024);
  });

  it('dresses in the own clothes whoever arrives with unknown ones', () => {
    expect(readMine({ ...mine, outfit: { ...mine.outfit, head: '<img>', shoes: 4 } })?.outfit).toEqual(PEOPLE.suso.outfit);
  });

  it.each([null, 4, 'x', [], {}, { ...mine, character: 'nobody' }, { ...mine, name: '' }, { ...mine, name: 4 }])('does not take %j for a person', (value) => {
    expect(readMine(value)).toBeNull();
  });

  it.each([null, {}, { ...options, map: 'atlantis' }, { ...options, difficulty: 'toString' }, { ...options, machines: 3 }])('does not take %j for options', (value) => {
    expect(readOptions(value)).toBeNull();
  });

  it.each([
    ['an unknown map', { map: 'atlantis' }],
    ['an unknown difficulty', { difficulty: 'mortal' }],
    ['a seed with decimals', { seed: 1.5 }],
    ['a negative round', { round: -1 }],
    ['an endless wait', { courtesyTicks: 1e9 }],
    ['nobody', { seats: [] }],
    ['five seats', { seats: [...race.seats, ...race.seats.slice(3)] }],
    ['the same person twice', { seats: [race.seats[0], race.seats[0]] }],
    ['a seat for a person and a machine', { seats: [{ ...race.seats[0], skill: 'easy' }] }],
    ['a seat for nobody', { seats: [{ ...race.seats[0], room: null }] }],
    ['a person without a name of the room', { seats: [{ ...race.seats[0], person: null }] }],
    ['a machine with the name of a person', { seats: [{ ...race.seats[3], person: 'p4' }] }],
    ['an endless name of the room', { seats: [{ ...race.seats[0], person: 'p'.repeat(65) }] }],
    ['a stranger', { seats: [{ ...race.seats[0], character: 'constructor' }] }],
  ])('refuses a race with %s', (_, change) => {
    expect(readRace({ ...race, ...change })).toBeNull();
  });
});

describe('who was gone at the start', () => {
  it('only names seats of the race', () => {
    expect(readGone({ ...race, gone: [2, 0, 9, -1, '1', null] }, race)).toEqual([0, 2]);
    expect([undefined, 'all', {}, 1].map((gone) => readGone({ ...race, gone }, race))).toEqual([[], [], [], []]);
  });
});

describe('the name of a person', () => {
  it.each([
    ['  Uxía   Brais ', 'Uxía Brais'],
    ['Maruxa Dorinda', 'Maruxa Dorin'],
    ['a\u202eb\u0000c\n', 'abc'],
    ['<b>eu</b>', '<b>eu</b>'],
    ['\u200b \u2028', null],
    ['', null],
    [7, null],
  ])('%j is read as %j', (name, read) => {
    expect(readName(name)).toBe(read);
  });

  it('counts letters, not halves of a letter', () => {
    expect([...readName('\u{1f600}'.repeat(20))!]).toHaveLength(12);
  });
});

describe('the reports of whoever leads', () => {
  it.each([null, 3, {}, { seed: 1, tick: 601, hash: '00000000' }, { seed: 1, tick: 600, hash: 'no' }])('does not take %j for a check', (value) => {
    expect(readCheck(value)).toBeNull();
  });

  it('wants one sound player for each seat', () => {
    const player = { x: 1, z: 2, exit: null, finishedAt: 30 };
    expect(readResult({ seed: 1, tick: 40, players: [player, player] }, 2)?.players).toEqual([player, player]);
    expect(readResult({ seed: 1, tick: 40, players: [player] }, 2)).toBeNull();
    expect(readResult({ seed: 1, tick: 40, players: [player, { ...player, x: null }] }, 2)).toBeNull();
    expect(readResult({ seed: 1, tick: 40, players: [player, { ...player, finishedAt: -1 }] }, 2)).toBeNull();
  });
});
