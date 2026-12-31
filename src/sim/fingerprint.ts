import { MATCH } from './tuning';
import type { Level, MatchState } from './types';

const OFFSET = 0x811c9dc5;
const PRIME = 0x01000193;

function mix(hash: number, value: number): number {
  const mixed = Math.imul(hash ^ value, PRIME);
  return mixed ^ (mixed >>> 15);
}

function hashOf(value: unknown, hash: number, words: DataView): number {
  if (typeof value === 'number') {
    words.setFloat64(0, value + 0);
    return mix(mix(hash, words.getInt32(0)), words.getInt32(4));
  }
  if (typeof value === 'string') return Array.from(value).reduce((sum, letter) => mix(sum, letter.charCodeAt(0)), hash);
  if (typeof value === 'object' && value !== null) {
    const parts = ArrayBuffer.isView(value) ? Array.from(value as Uint8Array) : Object.values(value);
    return parts.reduce((sum: number, part: unknown) => hashOf(part, sum, words), mix(hash, parts.length));
  }
  return mix(hash, value === true ? 1 : 2);
}

function withoutTheFirstMap(value: Level | MatchState): object {
  if (!('map' in value) || value.map !== 'porto') return value;
  const { map, ...rest } = value;
  return rest;
}

function withoutTheFirstCourtesy(value: object): object {
  if (!('courtesyTicks' in value) || value.courtesyTicks !== MATCH.courtesyTicks) return value;
  const { courtesyTicks, ...rest } = value;
  return rest;
}

export function fingerprint(value: Level | MatchState): string {
  return (hashOf(withoutTheFirstCourtesy(withoutTheFirstMap(value)), OFFSET, new DataView(new ArrayBuffer(8))) >>> 0).toString(16).padStart(8, '0');
}
