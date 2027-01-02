import { type PersonId, PERSON_IDS } from '../characters/people';
import type { Outfit } from '../characters/wardrobe/pieces';
import { type Language, LANGUAGES } from '../i18n/languages';
import { NEIGHBOUR_IDS } from '../i18n/neighbours';
import { type Bindings, parseBindings } from '../input/bindings';
import { parseOutfit, parsePerson } from '../shell/outfits';
import { PLAYABLE_MAPS } from '../sim/maps';
import { ITEM_IDS, type ItemId } from '../sim/tricks/types';
import { DIFFICULTIES, type Difficulty, MAP_IDS, type MapId } from '../sim/types';
import { readName } from './names';

export const MOTION_CHOICES = ['auto', 'full', 'calm'] as const;
export type MotionChoice = (typeof MOTION_CHOICES)[number];
export const HANDS_CHOICES = ['auto', 'one', 'two'] as const;
export type HandsChoice = (typeof HANDS_CHOICES)[number];
export const RIVAL_CHOICES = ['1', '2', '3'] as const;
export type RivalChoice = (typeof RIVAL_CHOICES)[number];
export const LAST_CALL_CHOICES = ['30', '60'] as const;
export type LastCallChoice = (typeof LAST_CALL_CHOICES)[number];

export type MapChoice = MapId | 'random';
export const MAP_CHOICES: readonly MapChoice[] = PLAYABLE_MAPS.length > 1 ? ['random', ...PLAYABLE_MAPS] : PLAYABLE_MAPS;

export interface Settings {
  language: Language;
  map: MapChoice;
  difficulty: Difficulty;
  rivals: RivalChoice;
  lastCall: LastCallChoice;
  effects: number;
  music: number;
  muted: boolean;
  motion: MotionChoice;
  hands: HandsChoice;
  leftHanded: boolean;
  vibration: boolean;
  slaps: boolean;
  items: boolean;
}

export interface SavedGamepad {
  id: string;
  bindings: Bindings;
}

export type Records = Record<Difficulty, number | null>;

export type Rounds = Record<Difficulty, number>;

type LaterMap = Exclude<MapId, 'porto'>;

export interface Profile {
  settings: Settings;
  character: PersonId;
  name: string | null;
  outfits: Record<PersonId, Outfit>;
  records: Records;
  mapRecords: Partial<Record<LaterMap, Records>>;
  trickRecords: Partial<Record<MapId, Records>>;
  rounds: Rounds;
  mapRounds: Partial<Record<LaterMap, Rounds>>;
  hintsSeen: string[];
  gamepads: SavedGamepad[];
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const STORAGE_KEY = 'marcho:profile';
const MOST_HINTS = 100;

const itemHint = (id: ItemId): string => `item:${id}`;

const NAMES_OF_NEIGHBOURS: readonly string[] = NEIGHBOUR_IDS;
const RENAMED_HINTS = new Map<string, string>(ITEM_IDS.filter((id) => !NAMES_OF_NEIGHBOURS.includes(id)).map((id) => [id, itemHint(id)]));

const LATER_MAPS = MAP_IDS.filter((id): id is LaterMap => id !== 'porto');

type Saved = Record<string, unknown>;

function asObject(value: unknown): Saved {
  return typeof value === 'object' && value !== null ? (value as Saved) : {};
}

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.find((option) => option === value) ?? fallback;
}

function level(value: unknown, fallback: number): number {
  return typeof value === 'number' && value >= 0 && value <= 1 ? value : fallback;
}

function byDifficulty<T>(value: unknown, parse: (value: unknown) => T): Record<Difficulty, T> {
  const saved = asObject(value);
  return Object.fromEntries(DIFFICULTIES.map((id) => [id, parse(saved[id])])) as Record<Difficulty, T>;
}

function parseRecords(value: unknown): Records {
  return byDifficulty(value, (time) => (typeof time === 'number' && Number.isFinite(time) && time > 0 ? time : null));
}

function parseRounds(value: unknown): Rounds {
  return byDifficulty(value, (round) => (Number.isSafeInteger(round) && (round as number) >= 0 ? (round as number) : 0));
}

function byMap<Map extends MapId, T>(value: unknown, maps: readonly Map[], parse: (value: unknown) => T): Partial<Record<Map, T>> {
  const saved = asObject(value);
  return Object.fromEntries(maps.filter((id) => Object.hasOwn(saved, id)).map((id) => [id, parse(saved[id])])) as Partial<Record<Map, T>>;
}

function parseGamepads(value: unknown): SavedGamepad[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry: unknown) => {
    const { id, bindings: saved } = asObject(entry);
    const bindings = parseBindings(saved);
    return typeof id === 'string' && Object.keys(bindings).length > 0 ? [{ id, bindings }] : [];
  });
}

function readJson(text: string | null): unknown {
  try {
    return JSON.parse(text ?? 'null');
  } catch {
    return null;
  }
}

export function parseProfile(text: string | null, language: Language): Profile {
  const saved = asObject(readJson(text));
  const settings = asObject(saved.settings);
  const outfits = asObject(saved.outfits);
  const hints = Array.isArray(saved.hintsSeen) ? saved.hintsSeen : [];
  return {
    settings: {
      language: oneOf(settings.language, LANGUAGES, language),
      map: oneOf<MapChoice>(settings.map, ['random', ...PLAYABLE_MAPS], 'porto'),
      difficulty: oneOf(settings.difficulty, DIFFICULTIES, 'easy'),
      rivals: oneOf(settings.rivals, RIVAL_CHOICES, '2'),
      lastCall: oneOf(settings.lastCall, LAST_CALL_CHOICES, '30'),
      effects: level(settings.effects, 0.8),
      music: level(settings.music, 0.5),
      muted: settings.muted === true,
      motion: oneOf(settings.motion, MOTION_CHOICES, 'auto'),
      hands: oneOf(settings.hands, HANDS_CHOICES, 'auto'),
      leftHanded: settings.leftHanded === true,
      vibration: settings.vibration !== false,
      slaps: settings.slaps === true,
      items: settings.items !== false,
    },
    character: parsePerson(saved.character),
    name: readName(saved.name),
    outfits: Object.fromEntries(PERSON_IDS.map((id) => [id, parseOutfit(outfits[id], id)])) as Record<PersonId, Outfit>,
    records: parseRecords(saved.records),
    mapRecords: byMap(saved.mapRecords, LATER_MAPS, parseRecords),
    trickRecords: byMap(saved.trickRecords, MAP_IDS, parseRecords),
    rounds: parseRounds(saved.rounds),
    mapRounds: byMap(saved.mapRounds, LATER_MAPS, parseRounds),
    hintsSeen: hints.filter((hint): hint is string => typeof hint === 'string').slice(0, MOST_HINTS).map((hint) => RENAMED_HINTS.get(hint) ?? hint),
    gamepads: parseGamepads(saved.gamepads),
  };
}

function browserStore(): KeyValueStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export class ProfileStore {
  readonly profile: Profile;

  constructor(
    language: Language,
    private readonly store: KeyValueStore | null = browserStore(),
  ) {
    this.profile = parseProfile(this.read(), language);
  }

  private read(): string | null {
    try {
      return this.store?.getItem(STORAGE_KEY) ?? null;
    } catch {
      return null;
    }
  }

  save(): boolean {
    if (!this.store) return false;
    try {
      this.store.setItem(STORAGE_KEY, JSON.stringify(this.profile));
      return true;
    } catch {
      return false;
    }
  }

  bindingsFor(id: string): Bindings | null {
    return this.profile.gamepads.find((gamepad) => gamepad.id === id)?.bindings ?? null;
  }

  saveBindings(id: string, bindings: Bindings): void {
    this.profile.gamepads = [...this.profile.gamepads.filter((gamepad) => gamepad.id !== id), { id, bindings }];
    this.save();
  }

  takeRound(difficulty: Difficulty, map: MapId = 'porto'): number {
    const rounds = map === 'porto' ? this.profile.rounds : (this.profile.mapRounds[map] ??= parseRounds(null));
    const round = rounds[difficulty];
    rounds[difficulty] = round + 1;
    this.save();
    return round;
  }

  bestTime(difficulty: Difficulty, map: MapId = 'porto', hasTricks = false): number | null {
    return this.recordsOf(map, hasTricks)?.[difficulty] ?? null;
  }

  addTime(difficulty: Difficulty, seconds: number, map: MapId = 'porto', hasTricks = false): boolean {
    const best = this.bestTime(difficulty, map, hasTricks);
    if (best !== null && seconds >= best) return false;
    const records = { ...(this.recordsOf(map, hasTricks) ?? parseRecords(null)), [difficulty]: seconds };
    if (hasTricks) this.profile.trickRecords[map] = records;
    else if (map === 'porto') this.profile.records = records;
    else this.profile.mapRecords[map] = records;
    this.save();
    return true;
  }

  private recordsOf(map: MapId, hasTricks: boolean): Records | undefined {
    if (hasTricks) return this.profile.trickRecords[map];
    return map === 'porto' ? this.profile.records : this.profile.mapRecords[map];
  }

  noteItemHint(id: ItemId): boolean {
    return this.noteHint(itemHint(id));
  }

  noteHint(id: string): boolean {
    const { hintsSeen } = this.profile;
    if (hintsSeen.includes(id)) return false;
    if (hintsSeen.length < MOST_HINTS) hintsSeen.push(id);
    this.save();
    return true;
  }
}
