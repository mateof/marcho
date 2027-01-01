import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Realtime } from '../../src/net/room';
import { type OnlineAccess, onlineAccess } from '../../src/net/trebello';
import { VERSION } from '../../src/net/version';
import { Shell } from '../../src/shell/Shell';
import { ProfileStore } from '../../src/storage/profile';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage, send } from '../support/fakeDom';
import { CALM, FakeClock, type FakeRoom, FakeServer } from '../support/fakeRoom';
import { FakeView } from '../support/fakeView';

vi.mock('../../src/ui/Portraits', () => ({
  Portraits: class {
    show(): void {}
    rest(): void {}
  },
}));

const reload = vi.fn();
let page: FakePage;
let clock: FakeClock;
let server: FakeServer;

async function pass(seconds: number): Promise<void> {
  for (let step = 0; step < seconds * 20; step++) {
    clock.pass(50);
    await vi.advanceTimersByTimeAsync(50);
  }
}

class Device {
  readonly view = new FakeView();
  readonly store = new ProfileStore('gl', null);
  overlay = new FakeElement('div');
  room: FakeRoom | null = null;
  ended = 0;
  failure: string | null = null;
  private frames: ((now: number) => void)[] = [];
  private readonly location = {
    href: 'https://trebello.example.com/game/',
    reload,
    replace(href: string): void {
      this.href = href;
    },
  };

  constructor(private readonly access: OnlineAccess) {
    this.open();
  }

  open(): void {
    this.use();
    this.overlay = new FakeElement('div');
    page.document.body.append(this.overlay);
    new Shell(this.view, new FakeElement('canvas') as unknown as HTMLCanvasElement, this.overlay as unknown as HTMLElement, this.store, onlineAccess()).start();
  }

  get screen(): string {
    return this.overlay.dataset.screen;
  }

  get race() {
    return this.view.setups.at(-1)!;
  }

  text(selector: string): string {
    return this.find(selector)[0]?.textContent ?? '';
  }

  find(selector: string): FakeElement[] {
    return this.overlay.querySelectorAll(selector).filter((node) => node.offsetParent !== null);
  }

  press(selector: string, index = 0): void {
    this.use();
    const found = this.find(selector)[index];
    if (!found) throw new Error(`Nothing to press at ${selector} in ${this.screen}`);
    found.click();
  }

  choose(text: string): void {
    this.use();
    const found = this.find('button').find(({ textContent }) => textContent === text);
    if (!found) throw new Error(`There is no ${text} in ${this.screen}`);
    found.click();
  }

  frame(seconds: number): void {
    this.use();
    for (let count = 0; count < seconds * 60; count++) for (const run of this.frames.splice(0)) run(performance.now() + (count * 1000) / 60);
  }

  async finish(): Promise<void> {
    const { view } = this;
    view.state.players.forEach((player, seat) => Object.assign(player, { mode: 'out', exit: 0, finishedAt: 600 + seat }));
    Object.assign(view.state, { tick: 700, over: true });
    view.hear([{ type: 'finish', player: this.race.own ?? 0, exit: 0 }], view.state, view.level);
    view.follow(view.state, view.level);
    this.race.link!.noteStatus('over');
    this.frame(4);
    await pass(0.5);
  }

  private use(): void {
    const enter = (shared?: unknown): Promise<FakeRoom> => {
      if (this.failure) return Promise.reject(Object.assign(new Error('No way in'), { code: this.failure }));
      if (this.access === 'owner' && !this.room && !shared) return Promise.reject(Object.assign(new Error('No room'), { code: 'no_room' }));
      if (shared) server.shared = shared;
      const room = this.room && !this.room.isGone ? this.room : server.join(CALM);
      this.room = room;
      const end = room.end.bind(room);
      room.end = () => {
        this.ended += 1;
        end();
      };
      server.tell();
      clock.pass(100);
      return Promise.resolve(room);
    };
    const realtime: Partial<Realtime> = {
      available: this.access !== 'needsPermission',
      reason: this.access === 'needsPermission' ? 'permission' : null,
      role: this.access === 'guest' ? 'guest' : 'owner',
      create: ({ shared }) => enter(shared),
      join: () => enter(),
    };
    Object.assign(window, { trebello: this.access === 'none' ? undefined : { realtime } });
    vi.stubGlobal('location', this.location);
    vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => this.frames.push(run));
  }
}

async function openRoom(guests = 1): Promise<Device[]> {
  const owner = new Device('owner');
  owner.press('.home .secondary');
  owner.press('.entry .primary');
  await pass(0.5);
  const friends: Device[] = [];
  for (let guest = 0; guest < guests; guest++) {
    const friend = new Device('guest');
    friend.press('.entry .primary');
    await pass(0.5);
    friends.push(friend);
  }
  return [owner, ...friends];
}

async function startRace(devices: readonly Device[]): Promise<void> {
  devices[0].press('.room .primary');
  await pass(3);
}

beforeEach(() => {
  vi.useFakeTimers();
  page = installFakePage();
  installFakeAudio();
  clock = new FakeClock();
  server = new FakeServer(clock, 1);
  vi.stubGlobal('cancelAnimationFrame', () => {});
  reload.mockClear();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('the way in', () => {
  it('offers nothing outside Trebello', () => {
    const device = new Device('none');
    expect(device.text('.home')).not.toContain('Xogar con amigos');
    expect(device.overlay.querySelectorAll('.entry, .room, .invite')).toEqual([]);
  });

  it('says what to do when the permission is missing, and offers no way in', () => {
    const device = new Device('needsPermission');
    device.press('.home .secondary');
    expect(device.text('.entry-problem')).toContain('Arcade');
    expect(device.find('.entry .primary')).toEqual([]);
  });

  it('takes a guest straight to the entry, with a name, and one tap leads to the room', async () => {
    const [owner, guest] = await openRoom();
    expect([owner.screen, guest.screen]).toEqual(['room', 'room']);
    expect(guest.text('.room-row.own b')).toBe('Maruxa 2');
    expect(owner.find('.room-row b').map(({ textContent }) => textContent)).toEqual(['Maruxa', 'Maruxa 2', 'Oco libre', 'Oco libre']);
  });

  it.each(['full', 'offline', 'share_url', 'something_new'])('explains a refusal with %s and lets try again', async (code) => {
    const device = new Device('guest');
    device.failure = code;
    device.press('.entry .primary');
    await pass(0.2);
    expect(device.screen).toBe('entry');
    expect(device.text('.entry-problem')).not.toBe('');
    expect(device.text('.entry .primary')).toBe('Entrar');
  });

  it('leaves the room that answers after going back', async () => {
    await openRoom(0);
    const guest = new Device('guest');
    guest.press('.entry .primary');
    guest.press('.entry .sheet-back');
    await pass(0.5);
    expect(guest.screen).toBe('home');
    expect(guest.room?.isGone).toBe(true);
  });

  it('offers to reload when the one who leads has another version', async () => {
    const host = server.join(CALM);
    const { map, difficulty, lastCall, slaps, items } = new ProfileStore('gl', null).profile.settings;
    host.setShared({ version: `${VERSION}-other`, options: { map, difficulty, lastCall, slaps, items, machines: '0' }, race: null });
    clock.pass(100);
    const guest = new Device('guest');
    guest.press('.entry .primary');
    await pass(0.5);
    expect([guest.text('.room .primary'), guest.room!.mine]).toEqual(['Actualizar', null]);
    guest.press('.room .primary');
    expect(reload).toHaveBeenCalled();
  });
});

describe('the room', () => {
  it('needs two people to start', async () => {
    const [owner] = await openRoom(0);
    expect(owner.find('.room .primary')[0].getAttribute('aria-disabled')).toBe('true');
    owner.press('.room .primary');
    await pass(2);
    expect(owner.screen).toBe('room');
  });

  it('shows who is ready, and the race that the one who leads chooses', async () => {
    const [owner, guest] = await openRoom();
    expect(owner.text('.room .primary')).toBe('Empezar sen agardar');
    guest.press('.room .primary');
    await pass(0.3);
    expect(owner.text('.room .primary')).toBe('Empezar');
    expect(owner.text('.room-state.ready')).toBe('Listo');
    guest.press('.room-card');
    expect(guest.screen).toBe('room');
    owner.press('.room-card');
    expect(owner.screen).toBe('roomRace');
    owner.overlay.querySelectorAll('input[name="room-machines"]').at(-1)!.click();
    await pass(0.3);
    expect(guest.find('.room-row').filter(({ dataset }) => dataset.kind === 'machine')).toHaveLength(2);
    expect(owner.store.profile.settings.rivals).toBe(new ProfileStore('gl', null).profile.settings.rivals);
  });

  it('only lets the owner remove people, who read why', async () => {
    const [owner, guest] = await openRoom();
    expect(guest.find('.room-button')).toHaveLength(1);
    owner.press('.room-button', 1);
    await pass(0.5);
    expect(guest.screen).toBe('entry');
    expect(guest.text('.entry-problem')).not.toBe('');
    expect(owner.find('.room-row').filter(({ dataset }) => dataset.kind === 'person')).toHaveLength(1);
  });

  it('carries a phrase to the others, no more than one every three seconds', async () => {
    const [owner, guest] = await openRoom();
    guest.press('.room .phrase', 0);
    guest.press('.room .phrase', 1);
    await pass(0.3);
    expect(owner.find('.room-bubble').map(({ textContent }) => textContent)).toEqual(['Veña!']);
    await pass(3.2);
    expect(owner.find('.room-bubble')).toEqual([]);
  });

  it('comes back alone to the room after reloading', async () => {
    const [, guest] = await openRoom();
    guest.store.profile.name = null;
    guest.open();
    await pass(0.5);
    expect(guest.screen).toBe('room');
    guest.press('.room .sheet-back');
    guest.open();
    await pass(0.5);
    expect(guest.screen).toBe('entry');
  });

  it('tells everybody that the room has closed', async () => {
    const [, guest] = await openRoom();
    server.close();
    await pass(0.3);
    expect(guest.screen).toBe('entry');
    expect(guest.text('.entry-problem')).not.toBe('');
  });
});

describe('the race', () => {
  it('starts for everybody with the same race, each in their own seat', async () => {
    const devices = await openRoom(2);
    await startRace(devices);
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing', 'playing']);
    expect(devices.map(({ view }) => view.paused)).toEqual([false, false, false]);
    expect(devices.map(({ race }) => race.own)).toEqual([0, 1, 2]);
    expect(new Set(devices.map(({ race }) => race.seed)).size).toBe(1);
    expect(devices[2].race.seats).toEqual(devices[0].race.seats);
  });

  it('waits for the slowest to load before starting', async () => {
    const devices = await openRoom();
    let finish = (): void => {};
    const prepare = devices[1].view.prepare.bind(devices[1].view);
    devices[1].view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise<void>((resolve) => (finish = resolve));
    };
    await startRace(devices);
    expect([devices[0].screen, server.race]).toEqual(['loading', null]);
    finish();
    await pass(1.5);
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
  });

  it('goes on under the menu, which offers to leave and not to start again', async () => {
    const devices = await openRoom();
    await startRace(devices);
    devices[1].press('.hud-pause');
    expect(devices[1].screen).toBe('pause');
    expect(devices[1].text('.pause h2')).toBe('Menú');
    expect(devices[1].find('.pause button').map(({ textContent }) => textContent)).not.toContain('Empezar de novo');
    expect(server.race).not.toBeNull();
  });

  it('does not open the menu when the window loses the focus', async () => {
    const devices = await openRoom();
    await startRace(devices);
    send(page.window, 'blur');
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
  });

  it('follows the others after getting out', async () => {
    const devices = await openRoom(2);
    await startRace(devices);
    const [owner] = devices;
    Object.assign(owner.view.state.players[0], { mode: 'out', exit: 0, finishedAt: 600 });
    owner.view.state.tick = 600;
    owner.view.hear([{ type: 'finish', player: 0, exit: 0 }], owner.view.state, owner.view.level);
    owner.view.follow(owner.view.state, owner.view.level);
    owner.frame(3);
    expect(owner.view.watched).toBe(1);
    owner.press('.hud-turn', 1);
    expect(owner.view.watched).toBe(2);
    expect(owner.text('.hud-watching')).toContain('Vendo a');
  });

  it('keeps the record until somebody goes back to the room, and the rematch has another seed', async () => {
    const devices = await openRoom();
    const [owner, guest] = devices;
    await startRace(devices);
    const first = owner.race.seed;
    for (const device of devices) await device.finish();
    expect(devices.map(({ screen }) => screen)).toEqual(['results', 'results']);
    expect([owner.ended, server.race === null]).toEqual([0, false]);
    guest.press('.results .primary');
    await pass(1);
    expect([guest.screen, owner.ended]).toEqual(['room', 0]);
    owner.press('.results .primary');
    await pass(2);
    expect([owner.screen, owner.ended, server.race]).toEqual(['room', 1, null]);
    expect(owner.text('.room .primary')).toBe('Empezar');
    await startRace(devices);
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
    expect(owner.race.seed).not.toBe(first);
    expect(devices.map(({ view }) => view.setups.length)).toEqual([2, 2]);
    expect(guest.race.seed).toBe(owner.race.seed);
  });

  it('lets somebody leave while the others go on, and come into the next one', async () => {
    const devices = await openRoom(2);
    await startRace(devices);
    const [owner, guest] = devices;
    guest.press('.hud-pause');
    guest.choose('Deixar a carreira');
    await pass(6);
    expect([guest.screen, owner.screen]).toEqual(['room', 'playing']);
    expect(guest.text('.room-status')).toBe('Aínda están correndo');
    expect(server.race).not.toBeNull();
  });

  it('comes into the next race when it arrives with one under way', async () => {
    const devices = await openRoom();
    await startRace(devices);
    const late = new Device('guest');
    late.press('.entry .primary');
    await pass(0.1);
    server.reload(late.room!);
    await pass(1);
    expect(late.screen).toBe('room');
    expect(late.text('.room-status')).toBe('Xa están correndo. Entras na seguinte');
  });

  it('comes back to the same race after reloading', async () => {
    const devices = await openRoom();
    await startRace(devices);
    const [, guest] = devices;
    const { seed } = guest.race;
    guest.open();
    await vi.advanceTimersByTimeAsync(1);
    server.reload(guest.room!);
    await pass(3);
    expect([guest.screen, guest.race.seed, guest.race.own]).toEqual(['playing', seed, 1]);
  });

  it('passes the lead on, and the new one can call the next race', async () => {
    const devices = await openRoom(2);
    await startRace(devices);
    const [owner, second, third] = devices;
    owner.room!.leave();
    await pass(1);
    expect([second.screen, third.screen]).toEqual(['playing', 'playing']);
    for (const device of [second, third]) await device.finish();
    second.press('.results .primary');
    third.press('.results .primary');
    await pass(4);
    expect(server.race).toBeNull();
    await startRace([second, third]);
    expect([second.screen, third.screen]).toEqual(['playing', 'playing']);
    expect(second.race.seats).toHaveLength(2);
  });

  it('goes back to the room when everybody else has left', async () => {
    const devices = await openRoom();
    await startRace(devices);
    devices[1].room!.leave();
    await pass(6);
    expect(devices[0].screen).toBe('room');
    expect(devices[0].text('.room-status')).toContain('Falta xente');
  });
});
