import { type PersonId, PERSON_IDS } from '../characters/people';
import type { Outfit } from '../characters/wardrobe/pieces';
import { type Language, LANGUAGES } from '../i18n/languages';
import { type Bindings, parseBindings } from '../input/bindings';
import { parseOutfit, parsePerson } from '../shell/outfits';
import { DIFFICULTIES, type Difficulty } from '../sim/types';

export const MOTION_CHOICES = ['auto', 'full', 'calm'] as const;
export type MotionChoice = (typeof MOTION_CHOICES)[number];
export const HANDS_CHOICES = ['auto', 'one', 'two'] as const;
export type HandsChoice = (typeof HANDS_CHOICES)[number];
export const RIVAL_CHOICES = ['1', '2', '3'] as const;
export type RivalChoice = (typeof RIVAL_CHOICES)[number];

export interface Settings {
  language: Language;
  difficulty: Difficulty;
  rivals: RivalChoice;
  effects: number;
  music: number;
  muted: boolean;
  motion: MotionChoice;
  hands: HandsChoice;
  leftHanded: boolean;
  vibration: boolean;
}

export interface SavedGamepad {
  id: string;
  bindings: Bindings;
}

export interface Profile {
  settings: Settings;
  character: PersonId;
  outfits: Record<PersonId, Outfit>;
  records: Record<Difficulty, number | null>;
  rounds: Record<Difficulty, number>;
  hintsSeen: string[];
  gamepads: SavedGamepad[];
}

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const STORAGE_KEY = 'marcho:profile';
const MOST_HINTS = 100;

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
      difficulty: oneOf(settings.difficulty, DIFFICULTIES, 'easy'),
      rivals: oneOf(settings.rivals, RIVAL_CHOICES, '2'),
      effects: level(settings.effects, 0.8),
      music: level(settings.music, 0.5),
      muted: settings.muted === true,
      motion: oneOf(settings.motion, MOTION_CHOICES, 'auto'),
      hands: oneOf(settings.hands, HANDS_CHOICES, 'auto'),
      leftHanded: settings.leftHanded === true,
      vibration: settings.vibration !== false,
    },
    character: parsePerson(saved.character),
    outfits: Object.fromEntries(PERSON_IDS.map((id) => [id, parseOutfit(outfits[id], id)])) as Record<PersonId, Outfit>,
    records: byDifficulty(saved.records, (value) =>
      typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null,
    ),
    rounds: byDifficulty(saved.rounds, (value) => (Number.isSafeInteger(value) && (value as number) >= 0 ? (value as number) : 0)),
    hintsSeen: hints.filter((hint): hint is string => typeof hint === 'string').slice(0, MOST_HINTS),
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

  takeRound(difficulty: Difficulty): number {
    const round = this.profile.rounds[difficulty];
    this.profile.rounds[difficulty] = round + 1;
    this.save();
    return round;
  }

  addTime(difficulty: Difficulty, seconds: number): boolean {
    const best = this.profile.records[difficulty];
    if (best !== null && seconds >= best) return false;
    this.profile.records[difficulty] = seconds;
    this.save();
    return true;
  }

  noteHint(id: string): boolean {
    const { hintsSeen } = this.profile;
    if (hintsSeen.includes(id)) return false;
    if (hintsSeen.length < MOST_HINTS) hintsSeen.push(id);
    this.save();
    return true;
  }
}
