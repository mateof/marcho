import type { Messages } from '../i18n/messages';

export const PHRASES = ['sayCome', 'sayLate', 'sayGood', 'sayAgain'] as const satisfies readonly (keyof Messages)[];

const PROBLEMS: Readonly<Record<string, keyof Messages>> = {
  permission: 'needsPermission',
  no_room: 'roomGone',
  full: 'roomFull',
  blocked: 'lineBlocked',
  offline: 'checkLine',
  busy: 'stillConnecting',
  too_many_rooms: 'tooManyRooms',
  share_url: 'needsShareUrl',
  home_only: 'onlyAtHome',
  too_large: 'tooMuchData',
  owner_only: 'onlyOwner',
  host_only: 'onlyHost',
  invalid: 'notUnderstood',
  unavailable: 'onlineUnavailable',
};

const ENDINGS: Readonly<Record<string, keyof Messages>> = {
  closed: 'roomClosed',
  kicked: 'youWereRemoved',
  replaced: 'openElsewhere',
  owner_away: 'ownerAway',
  idle: 'roomIdle',
  expired: 'roomExpired',
  permission: 'permissionRemoved',
  restart: 'trebelloRestarted',
  gone: 'roomGone',
};

export function problemText(code: string): keyof Messages {
  return PROBLEMS[code] ?? 'onlineUnavailable';
}

export function endingText(reason: string): keyof Messages {
  return ENDINGS[reason] ?? 'roomClosed';
}

export function phraseIn(data: unknown): number | null {
  const { phrase } = (data ?? {}) as { phrase?: unknown };
  return Number.isInteger(phrase) && (phrase as number) in PHRASES ? (phrase as number) : null;
}
