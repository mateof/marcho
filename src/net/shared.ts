import { type PersonId, PERSON_IDS } from '../characters/people';
import type { Outfit } from '../characters/wardrobe/pieces';
import type { MatchSeat, MatchSetup } from '../game/contract';
import { parseOutfit, parsePerson } from '../shell/outfits';
import { PLAYABLE_MAPS } from '../sim/maps';
import { MATCH } from '../sim/tuning';
import { DIFFICULTIES, type Difficulty, type MapId } from '../sim/types';
import { LAST_CALL_CHOICES, type LastCallChoice, MAP_CHOICES, type MapChoice } from '../storage/profile';
import { readName } from '../storage/names';

export const MOST_PEOPLE = 4;
export const MACHINE_CHOICES = ['0', '1', '2'] as const;
export type MachineChoice = (typeof MACHINE_CHOICES)[number];

const HIGHEST_SEED = 2 ** 31;
const LONGEST_ID = 64;
export const HIGHEST_ROUND = 1_000_000;

export interface Mine {
  character: PersonId;
  outfit: Outfit;
  name: string;
  isReady: boolean;
  loaded: number | null;
  left: number | null;
}

export interface OnlineOptions {
  map: MapChoice;
  difficulty: Difficulty;
  lastCall: LastCallChoice;
  slaps: boolean;
  items: boolean;
  machines: MachineChoice;
}

export interface OnlineSeat extends MatchSeat {
  character: PersonId;
  outfit: Outfit;
  name?: string;
  room: number | null;
  person: string | null;
}

export interface OnlineRace extends Omit<MatchSetup, 'seats' | 'own' | 'link'> {
  map: MapId;
  courtesyTicks: number;
  seats: readonly OnlineSeat[];
}

export interface Shared {
  version: string;
  options: OnlineOptions;
  race: OnlineRace | null;
}

type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields => (typeof value === 'object' && value !== null ? (value as Fields) : {});

function oneOf<Option extends string>(value: unknown, options: readonly Option[]): Option | null {
  return options.find((option) => option === value) ?? null;
}

function wholeUpTo(value: unknown, most: number): number | null {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= most ? (value as number) : null;
}

export function readMine(value: unknown): Mine | null {
  const { character, outfit, name, isReady, loaded, left } = fieldsOf(value);
  const known = readName(name);
  if (known === null || !oneOf(character, PERSON_IDS)) return null;
  const person = parsePerson(character);
  return { character: person, outfit: parseOutfit(outfit, person), name: known, isReady: isReady === true, loaded: wholeUpTo(loaded, HIGHEST_SEED), left: wholeUpTo(left, HIGHEST_SEED) };
}

export function readOptions(value: unknown): OnlineOptions | null {
  const { map, difficulty, lastCall, slaps, items, machines } = fieldsOf(value);
  const [place, level, wait, rivals] = [oneOf(map, MAP_CHOICES), oneOf(difficulty, DIFFICULTIES), oneOf(lastCall, LAST_CALL_CHOICES), oneOf(machines, MACHINE_CHOICES)];
  if (!place || !level || !wait || !rivals) return null;
  return { map: place, difficulty: level, lastCall: wait, slaps: slaps === true, items: items === true, machines: rivals };
}

function readSeat(value: unknown): OnlineSeat | null {
  const { character, outfit, name, skill, room, person } = fieldsOf(value);
  const dressed = oneOf(character, PERSON_IDS);
  const id = typeof person === 'string' && person.length <= LONGEST_ID ? person : null;
  const seat = wholeUpTo(room, MOST_PEOPLE - 1);
  const machine = oneOf(skill, DIFFICULTIES);
  if (!dressed || (seat === null) === (machine === null) || (seat === null) !== (id === null)) return null;
  const known = readName(name);
  return { character: dressed, outfit: parseOutfit(outfit, dressed), ...(known === null ? {} : { name: known }), skill: machine, room: seat, person: id };
}

export function readRace(value: unknown): OnlineRace | null {
  const { map, difficulty, seed, round, courtesyTicks, rules, seats } = fieldsOf(value);
  const [place, level] = [oneOf(map, PLAYABLE_MAPS), oneOf(difficulty, DIFFICULTIES)];
  const [maze, turn, wait] = [wholeUpTo(seed, HIGHEST_SEED), wholeUpTo(round, HIGHEST_ROUND), wholeUpTo(courtesyTicks, MATCH.limitTicks)];
  if (!place || !level || maze === null || turn === null || wait === null) return null;
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > MOST_PEOPLE) return null;
  const read = seats.map(readSeat).filter((seat) => seat !== null);
  const rooms = read.flatMap(({ room }) => room ?? []);
  if (read.length < seats.length || new Set(rooms).size < rooms.length) return null;
  const { slaps, items } = fieldsOf(rules);
  return { map: place, difficulty: level, seed: maze, round: turn, courtesyTicks: wait, rules: { slaps: slaps === true, items: items === true }, seats: read };
}

export function readGone(value: unknown, { seats }: OnlineRace): number[] {
  const { gone } = fieldsOf(value);
  return Array.isArray(gone) ? [...seats.keys()].filter((seat) => gone.includes(seat)) : [];
}

export function readShared(value: unknown): Shared | null {
  const { version, options, race } = fieldsOf(value);
  const read = readOptions(options);
  if (typeof version !== 'string' || !read) return null;
  return { version: version.slice(0, 64), options: read, race: readRace(race) };
}
