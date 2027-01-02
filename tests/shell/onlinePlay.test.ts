import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MESSAGES } from '../../src/i18n/messages';
import type { Realtime } from '../../src/net/room';
import { HIGHEST_ROUND, type OnlineRace, type Shared } from '../../src/net/shared';
import { type OnlineAccess, onlineAccess } from '../../src/net/trebello';
import { VERSION } from '../../src/net/version';
import { Shell } from '../../src/shell/Shell';
import { ProfileStore } from '../../src/storage/profile';
import { installFakeAudio } from '../support/fakeAudio';
import { FakeElement, type FakePage, installFakePage, send } from '../support/fakeDom';
import { CALM, FakeClock, type FakeRoom, FakeServer, raceOf, type Weather } from '../support/fakeRoom';
import { FakeView } from '../support/fakeView';
import { RunView } from '../support/runView';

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
let weather: Weather;

async function pass(seconds: number): Promise<void> {
  for (let step = 0; step < seconds * 20; step++) {
    clock.pass(50);
    await vi.advanceTimersByTimeAsync(50);
  }
}

class Device<View extends FakeView = FakeView> {
  readonly window = Object.assign(new EventTarget(), page.window);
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

  constructor(
    private readonly access: OnlineAccess,
    readonly view: View = new FakeView() as View,
  ) {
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

  escape(): void {
    this.use();
    send(this.window, 'keydown', { code: 'Escape', key: 'Escape' });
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

  showPage(isShown: boolean): void {
    this.use();
    page.document.hidden = !isShown;
    send(page.document, 'visibilitychange');
  }

  async reload(): Promise<void> {
    this.open();
    await vi.advanceTimersByTimeAsync(1);
    server.reload(this.room!);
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
      const room = this.room && (!this.room.isGone || server.comeBack(this.room)) ? this.room : server.join(weather);
      this.room = room;
      const end = room.end.bind(room);
      room.end = () => {
        this.ended += 1;
        end();
      };
      server.tell();
      clock.pass(weather.roundTrip + 50);
      return Promise.resolve(room);
    };
    const realtime: Partial<Realtime> = {
      available: this.access !== 'needsPermission',
      reason: this.access === 'needsPermission' ? 'permission' : null,
      role: this.access === 'guest' ? 'guest' : 'owner',
      create: ({ shared }) => enter(shared),
      join: () => enter(),
    };
    vi.stubGlobal('window', this.window);
    Object.assign(window, { trebello: this.access === 'none' ? undefined : { realtime } });
    vi.stubGlobal('location', this.location);
    vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => this.frames.push(run));
  }
}

async function openRoom<View extends FakeView = FakeView>(guests = 1, newView: () => View = () => new FakeView() as View): Promise<Device<View>[]> {
  const owner = new Device('owner', newView());
  owner.press('.home .secondary');
  owner.press('.entry .primary');
  await pass(0.5);
  const friends: Device<View>[] = [];
  for (let guest = 0; guest < guests; guest++) {
    const friend = new Device('guest', newView());
    friend.press('.entry .primary');
    await pass(0.5);
    friends.push(friend);
  }
  return [owner, ...friends];
}

async function openRoomLedByRogue(): Promise<{ devices: Device[]; rogue: FakeRoom }> {
  const [owner] = await openRoom(0);
  const rogue = server.join(CALM);
  const friend = new Device('guest');
  friend.press('.entry .primary');
  await pass(0.5);
  server.host = rogue.me;
  server.tell();
  await pass(5);
  return { devices: [owner, friend], rogue };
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
  weather = CALM;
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

  it('does not open the menu when the window loses the focus, and goes on when it comes back', async () => {
    const devices = await openRoom();
    await startRace(devices);
    for (const device of devices) send(device.window, 'blur');
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
    expect(devices.map(({ view }) => view.paused)).toEqual([true, true]);
    for (const device of devices) send(device.window, 'focus');
    expect(devices.map(({ view }) => view.paused)).toEqual([false, false]);
  });

  it('goes on when the tab that was hidden is shown again', async () => {
    const devices = await openRoom();
    await startRace(devices);
    const [owner] = devices;
    owner.showPage(false);
    expect([owner.screen, owner.view.paused]).toEqual(['playing', true]);
    owner.showPage(true);
    expect([owner.screen, owner.view.paused]).toEqual(['playing', false]);
  });

  it('stays at rest until the window is both seen and in use', async () => {
    const devices = await openRoom();
    await startRace(devices);
    const [owner] = devices;
    send(owner.window, 'blur');
    owner.showPage(false);
    owner.showPage(true);
    expect(owner.view.paused).toBe(true);
    send(owner.window, 'focus');
    expect(owner.view.paused).toBe(false);
    send(owner.window, 'blur');
    owner.showPage(false);
    send(owner.window, 'focus');
    expect(owner.view.paused).toBe(true);
    owner.showPage(true);
    expect(owner.view.paused).toBe(false);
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

describe('a race that cannot be understood', () => {
  const OTHER = { map: 'futuro' };

  it('does not block the room: whoever leads next ends it and starts another', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { devices, rogue } = await openRoomLedByRogue();
    const [owner] = devices;
    rogue.start({ tickMs: 1000 / 60, setup: OTHER });
    await pass(1);
    expect(error).toHaveBeenCalled();
    rogue.leave();
    await pass(5);
    expect([server.host, server.race, owner.ended]).toEqual(['p1', null, 1]);
    await startRace(devices);
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
  });

  it('asks to reload whoever cannot understand it, and stops asking when it ends', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { devices, rogue } = await openRoomLedByRogue();
    rogue.start({ tickMs: 1000 / 60, setup: OTHER });
    await pass(1);
    const seen = (): string[][] => devices.map((device) => [device.screen, device.text('.room .primary'), device.text('.room-status')]);
    expect(seen()).toEqual(Array(2).fill(['room', 'Actualizar', 'Tedes versións distintas do xogo']));
    rogue.end();
    await pass(0.5);
    expect(seen().map(([, main]) => main)).toEqual(['Estou listo', 'Estou listo']);
  });

  it('takes to the room whoever was racing when it replaces their race', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const devices = await openRoom();
    await startRace(devices);
    devices[0].room!.start({ tickMs: 1000 / 60, setup: null });
    await pass(1);
    expect(devices.map(({ screen }) => screen)).toEqual(['room', 'room']);
    await pass(5);
    expect(server.race).toBeNull();
    expect(devices[0].find('.room .primary')[0].getAttribute('aria-disabled')).toBe('false');
  });
});

describe('a room whose lead has another version', () => {
  const OLD = `${VERSION}-other`;
  const UNKNOWN = { map: 'futuro' };
  const options = (): unknown => {
    const { map, difficulty, lastCall, slaps, items } = new ProfileStore('gl', null).profile.settings;
    return { map, difficulty, lastCall, slaps, items, machines: '0' };
  };
  const tellLoaded = (room: FakeRoom, loaded: number | null): void => room.setMine({ character: 'suso', outfit: {}, name: 'Brais', isReady: true, loaded, left: null });

  async function openOldRoom(guests: number): Promise<{ host: FakeRoom; devices: Device[] }> {
    const host = server.join(CALM);
    host.setShared({ version: OLD, options: options(), race: null });
    await pass(0.2);
    const devices: Device[] = [];
    for (let guest = 0; guest < guests; guest++) {
      const device = new Device('guest');
      device.press('.entry .primary');
      await pass(0.5);
      devices.push(device);
    }
    return { host, devices };
  }

  async function openOldRace(): Promise<{ heir: Device; runner: FakeRoom }> {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { host, devices } = await openOldRoom(1);
    const runner = server.join(CALM);
    tellLoaded(runner, 77);
    await pass(0.5);
    host.start({ tickMs: 1000 / 60, setup: UNKNOWN });
    await pass(2);
    host.leave();
    await pass(10);
    return { heir: devices[0], runner };
  }

  it('lets everybody race when one of them takes the lead', async () => {
    const { host, devices } = await openOldRoom(2);
    expect(devices.map(({ room }) => room!.mine)).toEqual([null, null]);
    host.leave();
    await pass(3);
    expect(devices.map(({ room }) => room!.mine)).toEqual([expect.objectContaining({ loaded: null }), expect.objectContaining({ loaded: null })]);
    expect(devices[0].find('.room .primary')[0].getAttribute('aria-disabled')).toBe('false');
    await startRace(devices);
    expect(devices.map(({ screen, race }) => [screen, race.seats.length])).toEqual(Array(2).fill(['playing', 2]));
  });

  it('does not cut a race it cannot read while somebody runs it, and ends it after the last one', async () => {
    const { heir, runner } = await openOldRace();
    expect([server.host, server.race === null, heir.ended]).toEqual([heir.room!.me, false, 0]);
    expect([heir.text('.room-status'), heir.find('.room .primary')[0].getAttribute('aria-disabled')]).toEqual(['Aínda están correndo', 'true']);
    tellLoaded(runner, null);
    await pass(5);
    expect([server.race, heir.ended]).toEqual([null, 1]);
    expect(heir.find('.room .primary')[0].getAttribute('aria-disabled')).toBe('false');
  });

  it('ends a race it cannot read when it has lasted more than any race can', async () => {
    const { heir } = await openOldRace();
    await pass(240);
    expect(server.race).not.toBeNull();
    await pass(75);
    expect([server.race, heir.ended]).toEqual([null, 1]);
  });
});

describe('what whoever leads may send', () => {
  const sharedRace = (): OnlineRace => (server.shared as Shared).race!;

  it.each<[string, (shared: Shared) => unknown]>([
    ['nothing', () => null],
    ['options that do not exist', (shared) => ({ ...shared, options: { ...shared.options, map: 'futuro' } })],
    ['a race of ten', (shared) => ({ ...shared, race: { ...raceOf({ map: 'porto', difficulty: 'easy', seed: 3 }, 2), seats: Array(10).fill({}) } })],
    ['a race with seats that nobody has', (shared) => ({ ...shared, race: { ...raceOf({ map: 'porto', difficulty: 'easy', seed: 3 }, 4), seats: raceOf({ map: 'porto', difficulty: 'easy', seed: 3 }, 4).seats.slice(2) } })],
  ])('leaves everybody in the room with %s', async (_, change) => {
    const [owner, guest] = await openRoom();
    server.share(owner.room!, change(server.shared as Shared));
    await pass(1);
    expect(guest.screen).toBe('room');
  });

  it('loads the race that really starts when it is not the one that was announced', async () => {
    const devices = await openRoom(1, () => new RunView());
    const [owner, guest] = devices;
    guest.view.neverLoads = true;
    owner.press('.room .primary');
    await pass(2);
    guest.view.neverLoads = false;
    const announced = sharedRace();
    const real = { ...raceOf({ map: 'redes', difficulty: 'easy', seed: announced.seed }, 2, 2), gone: 'nobody' };
    owner.room!.start({ tickMs: 1000 / 60, setup: real });
    await live(devices, 5);
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
    expect(devices.map(({ race }) => [race.map, race.seats.length])).toEqual([['redes', 4], ['redes', 4]]);
    expect(devices.map(({ view }) => view.run!.state.players.length)).toEqual([4, 4]);
  });

  it('starts again after the highest round', async () => {
    const { devices, rogue } = await openRoomLedByRogue();
    const race = { ...raceOf({ map: 'porto', difficulty: 'easy', seed: 5 }, 3), round: HIGHEST_ROUND };
    rogue.setShared({ ...(server.shared as Shared), race });
    await pass(1);
    rogue.start({ tickMs: 1000 / 60, setup: race });
    await pass(1);
    expect(devices.map(({ screen, race: { round } }) => [screen, round])).toEqual(Array(2).fill(['playing', HIGHEST_ROUND]));
    for (const device of devices) {
      device.press('.hud-pause');
      device.choose('Deixar a carreira');
    }
    rogue.leave();
    await pass(8);
    await startRace(devices);
    expect(devices.map(({ screen, race: { round } }) => [screen, round])).toEqual(Array(2).fill(['playing', 0]));
  });
});

async function live(devices: readonly Device<RunView>[], seconds: number, isDone: () => boolean = () => false): Promise<number> {
  for (let step = 0; step < seconds * 20; step++) {
    if (isDone()) return step / 20;
    await pass(0.05);
    for (const device of devices) {
      for (let count = 0; count < 3; count++) {
        device.view.tick(1 / 60);
        device.frame(1 / 60);
      }
    }
  }
  return seconds;
}

describe('a race played for real', () => {
  const isPlaying = ({ screen }: Device<RunView>): boolean => screen === 'playing';
  const quits = (): number[] => server.race!.inputs.filter(([, , data]) => data === 'quit').map(([seat]) => seat);

  async function startAll(guests: number): Promise<Device<RunView>[]> {
    const devices = await openRoom(guests, () => new RunView());
    devices[0].press('.room .primary');
    await live(devices, 10, () => devices.every(isPlaying));
    await live(devices, 2);
    return devices;
  }

  it('goes from the room to the results, the same for everybody, and to a second one', async () => {
    const devices = await startAll(2);
    for (const turn of [1, 2]) {
      await live(devices, 400, () => devices.every(({ screen }) => screen === 'results'));
      expect(devices.map(({ screen }) => screen)).toEqual(['results', 'results', 'results']);
      const [first, ...others] = devices.map(({ view }) => JSON.stringify(view.run!.state.players));
      expect(others).toEqual([first, first]);
      expect(devices.map(({ race }) => race.link!.hasDiverged)).toEqual([false, false, false]);
      if (turn === 2) break;
      for (const device of devices) device.press('.results .primary');
      await live(devices, 2);
      devices[0].press('.room .primary');
      await live(devices, 10, () => devices.every(isPlaying));
      expect(devices.map(isPlaying)).toEqual([true, true, true]);
    }
  });

  it('does not wait for who gives up while it loads, and the machine has their seat from the first step', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, other, quitter] = devices;
    quitter.view.neverLoads = true;
    owner.press('.room .primary');
    await live(devices, 3);
    expect(devices.map(({ screen }) => screen)).toEqual(['loading', 'loading', 'loading']);
    quitter.escape();
    expect(await live(devices, 20, () => isPlaying(owner) && isPlaying(other))).toBeLessThan(2);
    expect(quitter.screen).toBe('room');
    await live(devices, 0.5);
    expect([owner, other].map(({ race }) => race.link!.drivers[2])).toEqual(['machine', 'machine']);
    expect(owner.race.link!.timelineOf(owner.race.seed)!.at(0)).toEqual([{ seat: 2, hasQuit: true }]);
  });

  it('starts without the slowest after twenty seconds, who can still come in', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, other, slow] = devices;
    let arrive = (): void => {};
    const prepare = slow.view.prepare.bind(slow.view);
    slow.view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise<void>((resolve) => (arrive = resolve));
    };
    owner.press('.room .primary');
    const waited = await live(devices, 40, () => isPlaying(owner) && isPlaying(other));
    expect(waited).toBeGreaterThan(19);
    expect(waited).toBeLessThan(23);
    expect(slow.screen).toBe('loading');
    arrive();
    await live(devices, 2);
    expect(slow.screen).toBe('playing');
    expect(owner.race.link!.drivers[2]).toBe('person');
  });

  it('starts although whoever leads leaves the room while it loads', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, second, third] = devices;
    const prepare = third.view.prepare.bind(third.view);
    let arrive = (): void => {};
    third.view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise<void>((resolve) => (arrive = resolve));
    };
    owner.press('.room .primary');
    await live(devices, 3);
    owner.room!.leave();
    await live(devices, 1);
    expect([server.host, second.screen, third.screen]).toEqual(['p2', 'loading', 'loading']);
    arrive();
    expect(await live(devices, 20, () => isPlaying(second) && isPlaying(third))).toBeLessThan(5);
    await live([second, third], 0.5);
    expect([second, third].map(({ race }) => race.link!.drivers)).toEqual([['machine', 'person', 'person'], ['machine', 'person', 'person']]);
  });

  it('gives the seat of who leaves the race to the machine on the same step for everybody', async () => {
    const devices = await startAll(2);
    const [owner, quitter, other] = devices;
    quitter.press('.hud-pause');
    quitter.choose('Deixar a carreira');
    await live(devices, 0.5);
    expect(quits()).toEqual([1]);
    expect([owner, other].map(({ race }) => race.link!.drivers[1])).toEqual(['machine', 'machine']);
    await live(devices, 400, () => owner.screen === 'results' && other.screen === 'results');
    expect(JSON.stringify(owner.view.run!.state.players)).toBe(JSON.stringify(other.view.run!.state.players));
    expect(quits()).toEqual([1]);
  });

  it('tells that somebody has left when the line comes back, if it was cut', async () => {
    const devices = await startAll(2);
    const [owner, quitter] = devices;
    quitter.room!.cut();
    await live(devices, 2.5);
    quitter.press('.hud-pause');
    quitter.choose('Deixar a carreira');
    await live(devices, 1);
    expect(quits()).toEqual([]);
    quitter.room!.reconnect();
    await live(devices, 2);
    expect(quits()).toEqual([1]);
    expect(owner.race.link!.drivers[1]).toBe('machine');
  });

  it('does not take back to the race who left it and loads the page again', async () => {
    const devices = await startAll(2);
    const [owner, quitter] = devices;
    quitter.press('.hud-pause');
    quitter.choose('Deixar a carreira');
    await live(devices, 1);
    quitter.open();
    await vi.advanceTimersByTimeAsync(1);
    server.reload(quitter.room!);
    await live(devices, 3);
    expect([quitter.screen, quitter.text('.room-status')]).toEqual(['room', 'Aínda están correndo']);
    expect(owner.race.link!.drivers[1]).toBe('machine');
  });

  it.each([2, 3])('goes on for who reloads the page after whoever leads left it, with %i people', async (people) => {
    const devices = await startAll(people - 1);
    const [owner, friend] = devices;
    owner.press('.hud-pause');
    owner.choose('Deixar a carreira');
    await live(devices, 5);
    const prepare = friend.view.prepare.bind(friend.view);
    friend.view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise((resolve) => setTimeout(resolve, 2000));
    };
    await friend.reload();
    await live(devices, 6);
    expect([server.race === null, owner.ended, friend.screen]).toEqual([false, 0, 'playing']);
  });

  it('ends when who was loading it again after a reload gives up, and another can start', async () => {
    const devices = await startAll(1);
    const [owner, friend] = devices;
    owner.press('.hud-pause');
    owner.choose('Deixar a carreira');
    await live(devices, 2);
    friend.view.neverLoads = true;
    await friend.reload();
    await live(devices, 6);
    expect([server.race === null, friend.screen]).toEqual([false, 'loading']);
    friend.view.neverLoads = false;
    friend.escape();
    await live(devices, 5);
    expect([server.race, owner.ended]).toEqual([null, 1]);
    owner.press('.room .primary');
    await live(devices, 10, () => devices.every(isPlaying));
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
  });

  it('goes on loading for the others when who gave it up takes the lead', async () => {
    const devices = await openRoom(3, () => new RunView());
    const [owner, heir, ...others] = devices;
    const arrivals: (() => void)[] = [];
    for (const { view } of others) {
      const prepare = view.prepare.bind(view);
      view.prepare = async (setup) => {
        await prepare(setup);
        await new Promise<void>((resolve) => arrivals.push(resolve));
      };
    }
    owner.press('.room .primary');
    await live(devices, 3);
    heir.escape();
    await live(devices, 1);
    owner.room!.leave();
    await live(devices, 5);
    expect([server.host, heir.screen, ...others.map(({ screen }) => screen)]).toEqual(['p2', 'room', 'loading', 'loading']);
    expect([heir.text('.room-status'), heir.find('.room .primary')[0].getAttribute('aria-disabled')]).toEqual(['Aínda están correndo', 'true']);
    for (const arrive of arrivals) arrive();
    await live(devices, 8);
    expect([server.race === null, heir.screen, ...others.map(({ screen }) => screen)]).toEqual([false, 'room', 'playing', 'playing']);
    expect(others[0].race.link!.drivers).toEqual(['machine', 'machine', 'person', 'person']);
  });

  it.each([50, 600])('starts without the slowest also when who gave it up leads, and does not cut it while they arrive, with %i ms there and back', async (roundTrip) => {
    weather = { roundTrip, jitter: 0 };
    const devices = await openRoom(2, () => new RunView());
    await live(devices, 2);
    const [owner, heir, slow] = devices;
    let arrive = (): void => {};
    const prepare = slow.view.prepare.bind(slow.view);
    slow.view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise<void>((resolve) => (arrive = resolve));
    };
    owner.press('.room .primary');
    await live(devices, 3);
    heir.escape();
    await live(devices, 1);
    owner.room!.leave();
    expect(await live(devices, 30, () => server.race !== null)).toBeLessThan(25);
    await live(devices, 8);
    expect([server.race === null, heir.screen, slow.screen]).toEqual([false, 'room', 'loading']);
    arrive();
    await live(devices, 3);
    expect(slow.screen).toBe('playing');
  });

  it('does not start when everybody who stays had given it up', async () => {
    const devices = await openRoom(1, () => new RunView());
    const [owner, heir] = devices;
    owner.view.neverLoads = true;
    owner.press('.room .primary');
    await live(devices, 3);
    heir.escape();
    await live(devices, 1);
    const start = vi.spyOn(heir.room!, 'start');
    owner.room!.leave();
    await live(devices, 3);
    expect([server.host, (server.shared as Shared).race, start.mock.calls]).toEqual(['p2', null, []]);
  });

  it('is called off for everybody when whoever leads gives it up while it loads', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, ...others] = devices;
    for (const { view } of others) view.neverLoads = true;
    owner.press('.room .primary');
    await live(devices, 3);
    owner.escape();
    await live(devices, 2);
    expect([(server.shared as Shared).race, server.race, ...devices.map(({ screen }) => screen)]).toEqual([null, null, 'room', 'room', 'room']);
  });

  it('does not take back to the race who left it, left the room and comes in again', async () => {
    const devices = await startAll(2);
    const [owner, quitter] = devices;
    quitter.press('.hud-pause');
    quitter.choose('Deixar a carreira');
    await live(devices, 1);
    const { me } = quitter.room!;
    quitter.press('.room .sheet-back');
    await live(devices, 1);
    expect(quitter.screen).toBe('entry');
    quitter.press('.entry .primary');
    await vi.advanceTimersByTimeAsync(1);
    server.reload(quitter.room!);
    await live(devices, 3);
    expect([quitter.room!.me, quitter.screen, quitter.text('.room-status')]).toEqual([me, 'room', 'Aínda están correndo']);
    expect(owner.race.link!.drivers[1]).toBe('machine');
  });

  it('says again that somebody has left when the first time is lost', async () => {
    const devices = await startAll(2);
    const [owner, quitter] = devices;
    vi.spyOn(quitter.room!, 'input').mockImplementationOnce(() => {});
    quitter.press('.hud-pause');
    quitter.choose('Deixar a carreira');
    await live(devices, 2);
    expect(quits()).toEqual([]);
    await live(devices, 4);
    expect(quits()).toEqual([1]);
    expect(owner.race.link!.drivers[1]).toBe('machine');
  });

  it('does not wait for who takes a free seat while it loads', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, other, leaver] = devices;
    let arrive = (): void => {};
    const prepare = other.view.prepare.bind(other.view);
    other.view.prepare = async (setup) => {
      await prepare(setup);
      await new Promise<void>((resolve) => (arrive = resolve));
    };
    owner.press('.room .primary');
    await live(devices, 2);
    leaver.room!.leave();
    await live(devices, 0.5);
    const late = new Device('guest', new RunView());
    late.press('.entry .primary');
    await live([owner, other, late], 2);
    expect([late.room!.seat, owner.screen]).toEqual([2, 'loading']);
    arrive();
    expect(await live([owner, other, late], 20, () => isPlaying(owner) && isPlaying(other))).toBeLessThan(3);
  });

  it('gives the slowest twenty seconds in every race, not since the first one', async () => {
    const devices = await startAll(1);
    const [owner, slow] = devices;
    for (const device of devices) {
      device.press('.hud-pause');
      device.choose('Deixar a carreira');
    }
    await live(devices, 25);
    slow.view.neverLoads = true;
    owner.press('.room .primary');
    const waited = await live(devices, 40, () => isPlaying(owner));
    expect(waited).toBeGreaterThan(19);
    expect(waited).toBeLessThan(23);
  });

  it('does not dress whoever takes a free seat as the one who had it', async () => {
    const devices = await openRoom(2, () => new RunView());
    const [owner, other, leaver] = devices;
    other.view.neverLoads = true;
    leaver.view.neverLoads = true;
    owner.press('.room .primary');
    await live(devices, 2);
    leaver.room!.leave();
    await live(devices, 0.5);
    const late = new Device('guest', new RunView());
    late.press('.entry .primary');
    await live([owner, other, late], 2);
    expect([late.room!.seat, late.screen]).toEqual([2, 'room']);
    await live([owner, other, late], 25, () => isPlaying(owner));
    await live([owner, other, late], 1);
    expect([late.screen, late.text('.room-status')]).toEqual(['room', 'Xa están correndo. Entras na seguinte']);
    expect(owner.race.link!.drivers[2]).toBe('machine');
  });

  it.each([50, 300, 600])('starts the race called right after giving up another, with %i ms there and back', async (roundTrip) => {
    weather = { roundTrip, jitter: 0 };
    const devices = await openRoom(1, () => new RunView());
    await live(devices, 2);
    const [owner] = devices;
    owner.press('.room .primary');
    await live(devices, 10, () => owner.screen === 'loading');
    const given = (server.shared as Shared).race!.seed;
    owner.escape();
    await live(devices, 0.1);
    owner.press('.room .primary');
    await live(devices, 15, () => devices.every(isPlaying));
    expect(devices.map(({ screen }) => screen)).toEqual(['playing', 'playing']);
    expect(devices[0].race.seed).not.toBe(given);
    expect(devices[1].race.seed).toBe(devices[0].race.seed);
  });
});

describe('the language of the room', () => {
  it('reaches the button of the own row', async () => {
    const [owner] = await openRoom();
    const label = (): string | null => owner.find('.room-row.own .room-button')[0].getAttribute('aria-label');
    const before = label();
    owner.store.profile.settings.language = 'en';
    await pass(1.5);
    expect([before, label()]).toEqual([MESSAGES.gl.characterAndOutfit, MESSAGES.en.characterAndOutfit]);
  });
});
