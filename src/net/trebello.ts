import { OnlineRoom } from './OnlineRoom';
import type { Realtime } from './room';
import { MOST_PEOPLE, type Shared } from './shared';

declare global {
  interface Window {
    trebello?: { realtime?: Realtime };
  }
}

export type OnlineAccess = 'owner' | 'guest' | 'needsPermission' | 'none';

const realtime = (): Realtime | undefined => window.trebello?.realtime;

export function onlineAccess(): OnlineAccess {
  const found = realtime();
  if (!found) return 'none';
  if (found.available) return found.role;
  return found.reason === 'permission' ? 'needsPermission' : 'none';
}

function usable(): Realtime {
  const found = realtime();
  if (!found?.available) throw new Error('Playing online needs Trebello and its permission');
  return found;
}

export async function createRoom(shared: Shared): Promise<OnlineRoom> {
  return new OnlineRoom(await usable().create({ seats: MOST_PEOPLE, shared }));
}

export function failureOf(error: unknown): string {
  const { code } = (error ?? {}) as { code?: unknown };
  return typeof code === 'string' ? code : 'unavailable';
}

export async function joinRoom(): Promise<OnlineRoom> {
  return new OnlineRoom(await usable().join());
}
