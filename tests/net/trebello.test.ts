import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Realtime } from '../../src/net/room';
import { createRoom, joinRoom, onlineAccess } from '../../src/net/trebello';
import { CALM, FakeClock, FakeServer } from '../support/fakeRoom';

const shared = { version: 'x', options: { map: 'porto', difficulty: 'easy', lastCall: '30', slaps: false, items: true, machines: '0' }, race: null } as const;

function offer(realtime?: Partial<Realtime>): void {
  vi.stubGlobal('window', realtime ? { trebello: { realtime } } : {});
}

describe('the way to Trebello', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('tells who can open a room', () => {
    offer();
    expect(onlineAccess()).toBe('none');
    offer({ available: false, reason: 'permission' });
    expect(onlineAccess()).toBe('needsPermission');
    offer({ available: false, reason: null });
    expect(onlineAccess()).toBe('none');
    offer({ available: true, reason: null, role: 'guest' });
    expect(onlineAccess()).toBe('guest');
  });

  it('asks for four seats, and refuses without Trebello', async () => {
    const clock = new FakeClock();
    const room = new FakeServer(clock, 1).join(CALM);
    const create = vi.fn<Realtime['create']>(() => Promise.resolve(room));
    offer({ available: true, reason: null, role: 'owner', create, join: () => Promise.resolve(room) });
    expect((await createRoom(shared)).room).toBe(room);
    expect(create).toHaveBeenCalledWith({ seats: 4, shared });
    expect((await joinRoom()).room).toBe(room);
    offer();
    await expect(joinRoom()).rejects.toThrow('needs Trebello');
  });
});
