import type { Effects } from './tricks/types';
import { MATCH } from './tuning';
import type { Level, MatchState } from './types';

const OFFSET = 0x811c9dc5;
const PRIME = 0x01000193;

function mix(hash: number, value: number): number {
  const mixed = Math.imul(hash ^ value, PRIME);
  return mixed ^ (mixed >>> 15);
}

const LEFT_OUT: Record<string, (part: unknown) => boolean> = {
  map: (part) => part === 'porto',
  heights: (part) => (part as Int8Array).every((height) => height === 0),
  drops: (part) => (part as unknown[]).length === 0,
  streams: (part) => (part as unknown[]).length === 0,
  fall: (part) => part === null,
  dryBank: (part) => part === 0,
  slides: (part) => (part as unknown[]).length === 0,
  turbos: (part) => (part as unknown[]).length === 0,
  slide: (part) => part === null,
  sips: (part) => (part as unknown[]).length === 0,
  item: (part) => part === null,
  itemHeld: (part) => part === false,
  effects: (part) => Object.values(part as Effects).every((ticks) => ticks === 0),
  guardTicks: (part) => part === 0,
  tricks: (part) => part === null,
  jumpHeight: () => true,
  courtesyTicks: (part) => part === MATCH.courtesyTicks,
};

function partsOf(value: object): unknown[] {
  return Object.entries(value).flatMap(([field, part]) => (LEFT_OUT[field]?.(part) ? [] : [part]));
}

function hashOf(value: unknown, hash: number, words: DataView): number {
  if (typeof value === 'number') {
    words.setFloat64(0, value + 0);
    return mix(mix(hash, words.getInt32(0)), words.getInt32(4));
  }
  if (typeof value === 'string') return Array.from(value).reduce((sum, letter) => mix(sum, letter.charCodeAt(0)), hash);
  if (typeof value === 'object' && value !== null) {
    const parts = ArrayBuffer.isView(value) ? Array.from(value as Uint8Array) : partsOf(value);
    return parts.reduce((sum: number, part: unknown) => hashOf(part, sum, words), mix(hash, parts.length));
  }
  return mix(hash, value === true ? 1 : 2);
}

export function fingerprint(value: Level | MatchState): string {
  return (hashOf(value, OFFSET, new DataView(new ArrayBuffer(8))) >>> 0).toString(16).padStart(8, '0');
}
