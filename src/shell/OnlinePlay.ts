import { PEOPLE } from '../characters/people';
import type { Outfit } from '../characters/wardrobe/pieces';
import type { MatchSetup } from '../game/contract';
import { fill } from '../i18n/format';
import { MESSAGES, type Messages } from '../i18n/messages';
import type { Mate, OnlineRoom } from '../net/OnlineRoom';
import type { LinkState } from '../net/room';
import type { Mine, OnlineOptions, OnlineRace } from '../net/shared';
import { createRoom, failureOf, joinRoom, type OnlineAccess } from '../net/trebello';
import { VERSION } from '../net/version';
import { noteInRoom, wasInRoom } from '../net/visit';
import { MATCH, TICK_RATE } from '../sim/tuning';
import type { MapId, MatchState } from '../sim/types';
import type { ProfileStore } from '../storage/profile';
import { OnlineHud } from '../ui/OnlineHud';
import { EntryScreen } from '../ui/screens/EntryScreen';
import { InviteScreen } from '../ui/screens/InviteScreen';
import { RaceScreen } from '../ui/screens/RaceScreen';
import { type RoomModel, type RoomRow, RoomScreen } from '../ui/screens/RoomScreen';
import { inOrder, LEAST_PEOPLE, machinesFor, namesOf, optionsFrom, planRace, racersOf, roundAfter } from './onlinePlan';
import { endingText, phraseIn, PHRASES, problemText } from './onlineTexts';
import { freshSeed } from './plan';

export type OnlineScreen = 'entry' | 'room' | 'roomRace' | 'invite';

export interface OnlineStage {
  readonly screen: string | null;
  visit(...screens: ('home' | OnlineScreen)[]): void;
  open(screen: OnlineScreen | 'character'): void;
  close(): void;
  load(setup: MatchSetup): Promise<boolean>;
  waitForOthers(): void;
  begin(): void;
  leaveRace(): void;
  watch(seat: number | null): void;
  showPortrait(image: HTMLImageElement, person: { id: string; outfit: Outfit }): void;
  showBubble(seat: number, text: string): void;
}

type Phase = 'room' | 'loading' | 'racing';

const CHECK_EVERY = 1000;
const LONGEST_LOADING = 20_000;
const LONGEST_RACE = (MATCH.limitTicks / TICK_RATE) * 1000 + 60_000;
const ASKS_AGAIN = 3000;
const AWAY_LASTS = 10_000;
const NEWS_LAST = 4000;
const PHRASE_LASTS = 3000;
const WATCHES_AFTER = 1.5;
const CUT_SHOWS_AFTER = 1;
const GIVES_UP_AFTER = 30;
const ROUNDS = 100;

const now = (): number => performance.now();

export class OnlinePlay {
  readonly entry: EntryScreen;
  readonly room: RoomScreen;
  readonly roomRace: RaceScreen;
  readonly invite: InviteScreen;
  readonly hud: OnlineHud;
  private link: OnlineRoom | null = null;
  private phase: Phase = 'room';
  private attempts = 0;
  private isConnecting = false;
  private problem: keyof Messages | null = null;
  private mine: Pick<Mine, 'isReady' | 'loaded' | 'left'> = { isReady: false, loaded: null, left: null };
  private options: OnlineOptions;
  private wasHost = false;
  private planned: OnlineRace | null = null;
  private taken: OnlineRace | null = null;
  private isLoaded = false;
  private raced: number | null = null;
  private called: { seed: number; at: number } | null = null;
  private racingSince: number | null = null;
  private startedAt = -Infinity;
  private endedAt = -Infinity;
  private quitAt = -Infinity;
  private callingUntil = 0;
  private round = freshSeed() % ROUNDS;
  private lastMap: MapId | null = null;
  private timer = 0;
  private known: ReadonlyMap<string, string> | null = null;
  private host: string | null = null;
  private choice = '';
  private readonly seenAt = new Map<string, number>();
  private news: { text: string; until: number } | null = null;
  private readonly bubbles = new Map<string, number>();
  private saidAt = -Infinity;
  private invitation: { url: string; qr: string } | null = null;
  private linkNote: keyof Messages | null = null;
  private inviteNote: keyof Messages | null = null;
  private watched: number | null = null;
  private runners: readonly number[] = [];
  private outFor = 0;
  private cutFor = 0;

  constructor(
    private readonly access: OnlineAccess,
    private readonly store: ProfileStore,
    private readonly stage: OnlineStage,
  ) {
    this.options = optionsFrom(store.profile.settings);
    this.entry = new EntryScreen({
      rename: (name) => this.rename(name),
      openCharacter: () => stage.open('character'),
      enter: () => void this.enter(),
      back: () => stage.close(),
    });
    this.room = new RoomScreen({
      back: () => this.leaveRoom(),
      share: () => void this.shareLink(),
      copy: () => void this.copyLink(),
      showQr: () => this.openInvitation(null),
      openRace: () => stage.open('roomRace'),
      openCharacter: () => stage.open('character'),
      remove: (id) => this.remove(id),
      say: (phrase) => this.say(phrase),
      go: () => this.go(),
    });
    this.roomRace = new RaceScreen(
      {
        chooseMap: (map) => this.choose({ map }),
        chooseDifficulty: (difficulty) => this.choose({ difficulty }),
        chooseRivals: () => {},
        chooseLastCall: (lastCall) => this.choose({ lastCall }),
        play: () => stage.close(),
        back: () => stage.close(),
      },
      {
        chooseMachines: (machines) => this.choose({ machines }),
        allowItems: (items) => this.choose({ items }),
        allowSlaps: (slaps) => this.choose({ slaps }),
      },
    );
    this.invite = new InviteScreen({ copy: () => void this.copyLink(), back: () => stage.close() });
    this.hud = new OnlineHud({
      watch: (step) => this.turnTo(step),
      say: (phrase) => this.say(phrase),
      retry: () => {
        this.cutFor = CUT_SHOWS_AFTER;
      },
      leave: () => this.goToRoom(),
    });
  }

  private get messages(): Messages {
    return MESSAGES[this.store.profile.settings.language];
  }

  private get name(): string {
    return this.store.profile.name ?? PEOPLE[this.store.profile.character].name;
  }

  get isInRoom(): boolean {
    return this.link !== null;
  }

  arrive(): void {
    if (wasInRoom()) {
      this.stage.visit('home', 'entry');
      void this.enter(false);
    } else if (this.access === 'guest') this.stage.visit('home', 'entry');
  }

  translate(): void {
    const { messages } = this;
    this.roomRace.translate(messages);
    this.invite.translate(messages);
    this.hud.translate(messages);
    this.refresh();
  }

  cancelEntry(): void {
    this.attempts += 1;
    this.isConnecting = false;
    this.problem = null;
  }

  async enter(canCreate = true): Promise<void> {
    if (this.isConnecting || this.link) return;
    const attempt = ++this.attempts;
    this.isConnecting = true;
    this.problem = null;
    this.refresh();
    try {
      const link = await this.findRoom(canCreate);
      if (attempt !== this.attempts) {
        link.dispose();
        link.room.leave();
        return;
      }
      this.isConnecting = false;
      this.settle(link, !canCreate);
    } catch (error) {
      console.warn('The room could not be entered', error);
      if (attempt !== this.attempts) return;
      this.isConnecting = false;
      this.problem = problemText(failureOf(error));
      noteInRoom(false);
      this.refresh();
    }
  }

  private async findRoom(canCreate: boolean): Promise<OnlineRoom> {
    try {
      return await joinRoom();
    } catch (error) {
      if (!canCreate || this.access !== 'owner' || failureOf(error) !== 'no_room') throw error;
      return createRoom({ version: VERSION, options: optionsFrom(this.store.profile.settings), race: null });
    }
  }

  private settle(link: OnlineRoom, isReturning: boolean): void {
    this.link = link;
    this.phase = 'room';
    this.wasHost = false;
    this.planned = null;
    this.taken = null;
    this.raced = null;
    this.called = null;
    this.racingSince = null;
    this.known = null;
    this.news = null;
    this.invitation = null;
    this.linkNote = null;
    this.quitAt = -Infinity;
    this.bubbles.clear();
    this.seenAt.clear();
    noteInRoom(true);
    link.on('room', () => this.sync());
    link.on('start', () => {
      this.racingSince = now();
      this.sync();
    });
    link.on('status', (status) => this.noteStatus(status));
    link.on('line', (line) => this.noteLine(line));
    link.on('message', ({ from, data }) => this.hear(from, data));
    link.on('closed', (reason) => this.noteClosed(reason));
    this.timer = window.setInterval(() => this.sync(), CHECK_EVERY);
    const before = link.mates.find(({ isMe }) => isMe)?.mine;
    this.mine = { isReady: false, loaded: null, left: before?.left ?? null };
    if (isReturning && before) this.takeBack(before);
    else if (!this.isOtherVersion(link)) this.tellMine();
    this.stage.visit('room');
    void this.askInvitation();
    this.sync();
  }

  private takeBack({ character, outfit, name, isReady, loaded, left }: Mine): void {
    const { profile } = this.store;
    profile.character = character;
    profile.outfits[character] = outfit;
    if (name !== this.name) profile.name = name;
    this.mine = { isReady, loaded, left };
  }

  private forgetRoom(): void {
    window.clearInterval(this.timer);
    this.link?.dispose();
    this.link = null;
    noteInRoom(false);
    this.stage.leaveRace();
    this.stage.visit('home', 'entry');
  }

  leaveRoom(): void {
    const { link } = this;
    if (!link) return;
    this.problem = null;
    this.forgetRoom();
    link.room.leave();
    this.refresh();
  }

  private noteClosed(reason: string): void {
    this.problem = endingText(reason);
    this.forgetRoom();
    this.refresh();
  }

  private isOtherVersion({ isHost, isUnreadable, shared }: OnlineRoom): boolean {
    return !isHost && (isUnreadable || shared?.version !== VERSION);
  }

  private tellMine(change: Partial<Pick<Mine, 'isReady' | 'loaded' | 'left'>> = {}): void {
    const { character, outfits } = this.store.profile;
    Object.assign(this.mine, change);
    this.link?.setMine({ character, outfit: outfits[character], name: this.name, ...this.mine });
  }

  noteLook(): void {
    if (this.link && !this.isOtherVersion(this.link)) this.tellMine();
    this.refresh();
  }

  private rename(name: string | null): void {
    this.store.profile.name = name;
    this.store.save();
  }

  private choose(change: Partial<OnlineOptions>): void {
    const { link } = this;
    if (!link?.isHost) return;
    this.options = { ...this.options, ...change };
    this.plan(link, this.planned);
    this.refresh();
  }

  private plan(link: OnlineRoom, race: OnlineRace | null): void {
    this.planned = race;
    link.setShared({ version: VERSION, options: this.options, race });
  }

  private sync(): void {
    const { link } = this;
    if (!link || link.isClosed) return;
    this.keepOptions(link);
    if (!this.isOtherVersion(link) && !link.mates.find(({ isMe }) => isMe)?.mine) this.tellMine();
    this.racingSince = link.room.racing ? (this.racingSince ?? now()) : null;
    this.noteChanges(link);
    this.takeRace(link);
    this.quitLeftRace(link);
    if (link.isHost) this.lead(link);
    this.refresh();
  }

  private keepOptions(link: OnlineRoom): void {
    const { shared, isHost } = link;
    if (shared && (!isHost || !this.wasHost)) this.options = shared.options;
    if (isHost && !this.wasHost) this.planned = shared?.race ?? null;
    if (isHost && shared?.version !== VERSION) this.plan(link, null);
    this.wasHost = isHost;
  }

  private noteChanges(link: OnlineRoom): void {
    const { mates } = link;
    const names = namesOf(mates);
    const present = new Map(mates.filter(({ mine }) => mine !== null).map(({ id }) => [id, names.get(id)!]));
    for (const { id, online } of mates) if (online || !this.seenAt.has(id)) this.seenAt.set(id, now());
    const host = mates.find(({ isHost }) => isHost);
    const choice = JSON.stringify(link.shared?.options);
    if (this.known) {
      const { messages } = this;
      for (const [id, name] of present) if (!this.known.has(id) && id !== link.room.me) this.tell(fill(messages.friendCame, { name }));
      for (const [id, name] of this.known) if (!present.has(id) && id !== link.room.me) this.tell(fill(messages.friendLeft, { name }));
      if (host && choice !== this.choice && !host.isMe) this.tell(fill(messages.raceChanged, { name: names.get(host.id) ?? '' }));
      if (host && host.id !== this.host) this.tell(host.isMe ? messages.youHost : fill(messages.newHost, { name: names.get(host.id) ?? '' }));
    }
    this.known = present;
    this.host = host?.id ?? null;
    this.choice = choice;
  }

  private tell(text: string): void {
    this.news = { text, until: now() + NEWS_LAST };
  }

  private takeRace(link: OnlineRoom): void {
    if (link.isUnreadable) {
      if (this.phase !== 'room') this.goToRoom();
      return;
    }
    const race = link.race ?? link.shared?.race ?? null;
    if (link.race) this.raced = link.race.seed;
    if (!race) {
      if (this.phase === 'loading') this.goToRoom();
      return;
    }
    if (this.called?.seed !== race.seed) this.called = { seed: race.seed, at: now() };
    if (race.seed === this.mine.left) return;
    if (JSON.stringify(race) !== JSON.stringify(this.taken)) {
      const own = link.ownSeatIn(race);
      if (own !== null && !this.isOtherVersion(link)) void this.enterRace(link, race, own);
    } else if (this.phase === 'loading' && this.isLoaded && link.timelineOf(race.seed)) this.begin();
    else if (this.phase === 'loading' && link.race && this.mine.loaded !== race.seed) this.tellMine({ loaded: race.seed });
    else if (this.phase === 'racing' && link.status !== 'over' && this.isAlone(link, race)) this.goToRoom();
  }

  private isAlone(link: OnlineRoom, race: OnlineRace): boolean {
    return link.matesIn(race).every(({ isMe }) => isMe);
  }

  private quitLeftRace(link: OnlineRoom): void {
    if (link.race?.seed !== this.mine.left || !link.isOnline || now() < this.quitAt + ASKS_AGAIN) return;
    if (link.quitRace()) this.quitAt = now();
  }

  private async enterRace(link: OnlineRoom, race: OnlineRace, own: number): Promise<void> {
    this.taken = race;
    this.round = race.round;
    this.lastMap = race.map;
    this.phase = 'loading';
    this.isLoaded = false;
    this.callingUntil = 0;
    this.quitAt = -Infinity;
    this.bubbles.clear();
    this.tellMine({ isReady: false, loaded: link.room.racing ? race.seed : null });
    const isPrepared = await this.stage.load({ ...race, own, link });
    if (!isPrepared || this.link !== link || this.taken !== race || this.phase !== 'loading') return;
    this.isLoaded = true;
    this.stage.waitForOthers();
    this.tellMine({ loaded: race.seed });
    if (link.timelineOf(race.seed)) this.begin();
  }

  private begin(): void {
    this.phase = 'racing';
    this.watched = null;
    this.runners = [];
    this.outFor = 0;
    this.cutFor = 0;
    this.stage.begin();
  }

  loadAgain(): void {
    const { link, taken } = this;
    if (!link || !taken) return;
    if (link.isHost && !link.room.racing) this.callRace(link);
    else void this.enterRace(link, taken, link.ownSeatIn(taken) ?? 0);
  }

  goToRoom(isReady = false): void {
    const { link } = this;
    if (!link) return;
    const isUnderWay = this.phase === 'racing' && link.race !== null && link.status !== 'over' && link.status !== 'stopped';
    if (this.phase === 'loading' && link.isHost && !link.room.racing) this.plan(link, null);
    this.phase = 'room';
    this.isLoaded = false;
    this.tellMine({ isReady, loaded: null, left: this.taken?.seed ?? this.mine.left });
    if (!isUnderWay) this.stage.leaveRace();
    this.stage.visit('room');
    this.sync();
  }

  private noteStatus(status: OnlineRoom['status']): void {
    if (status === 'over') {
      if (this.phase === 'racing') this.tellMine({ loaded: null });
      else if (this.phase === 'room') this.stage.leaveRace();
    } else if (status === 'stopped' && this.phase === 'racing' && !this.link?.isClosed) this.goToRoom();
    this.sync();
  }

  private noteLine(line: LinkState): void {
    if (line === 'open' && this.linkNote === 'checkLine') void this.askInvitation();
    this.refresh();
  }

  private lead(link: OnlineRoom): void {
    const race = this.planned;
    if (link.room.racing) {
      if (this.phase === 'room' && !this.isBusyRacing(link) && now() > this.endedAt + ASKS_AGAIN && now() > this.callingUntil) this.end(link);
      return;
    }
    if (!race) return;
    if (this.raced === race.seed || link.matesIn(race).every(({ mine }) => mine?.left === race.seed)) {
      this.plan(link, null);
      return;
    }
    const isLate = this.called?.seed === race.seed && now() - this.called.at > LONGEST_LOADING;
    const isSomebodyLoading = link.matesIn(race).some(({ online, mine }) => online && mine?.loaded !== race.seed && mine?.left !== race.seed);
    if ((isSomebodyLoading && !isLate) || now() < this.startedAt + ASKS_AGAIN) return;
    this.startedAt = now();
    this.callingUntil = this.startedAt + ASKS_AGAIN;
    link.startRace(race);
  }

  private end(link: OnlineRoom): void {
    this.endedAt = now();
    this.plan(link, null);
    link.room.end();
  }

  private isBusyRacing(link: OnlineRoom): boolean {
    const { race, room, status, isUnreadable } = link;
    if (!room.racing) return link.isHost && this.planned !== null && this.planned.seed === this.mine.left;
    if (this.racingSince !== null && now() - this.racingSince > LONGEST_RACE) return false;
    if (!race && !isUnreadable) return true;
    if (race && status === 'over') return false;
    const runners = race ? link.matesIn(race).filter(({ mine }) => mine?.loaded === race.seed) : link.mates.filter(({ mine }) => mine && mine.loaded !== null);
    return runners.some(({ id, isMe, online }) => !isMe && (online || now() - (this.seenAt.get(id) ?? 0) < AWAY_LASTS));
  }

  private go(): void {
    const { link } = this;
    if (!link) return;
    if (this.isOtherVersion(link)) location.reload();
    else if (!link.isOnline) return;
    else if (!link.isHost) {
      this.tellMine({ isReady: !this.mine.isReady });
      this.refresh();
    } else if (this.canCall(link)) this.callRace(link);
  }

  private canCall(link: OnlineRoom): boolean {
    return link.isOnline && now() > this.callingUntil && !this.isBusyRacing(link) && racersOf(link.mates).length >= LEAST_PEOPLE;
  }

  private callRace(link: OnlineRoom): void {
    if (link.room.racing) link.room.end();
    this.callingUntil = now() + ASKS_AGAIN;
    this.plan(link, planRace(link.mates, this.options, freshSeed(), roundAfter(this.round), this.lastMap));
    this.refresh();
  }

  private remove(id: string): void {
    this.invitation = null;
    this.link?.room.kick(id);
    void this.askInvitation();
  }

  private async askInvitation(): Promise<void> {
    const { link } = this;
    if (!link?.isOwner) return;
    this.linkNote = this.invitation ? null : 'makingLink';
    try {
      const invitation = await link.room.invite();
      if (this.link !== link) return;
      this.invitation = invitation;
      this.linkNote = null;
    } catch (error) {
      if (this.link !== link) return;
      console.warn('The link of the room could not be made', error);
      this.linkNote = problemText(failureOf(error));
    }
    this.refresh();
  }

  private async shareLink(): Promise<void> {
    if (!this.invitation) return;
    const { comeToRoom, title } = this.messages;
    try {
      await navigator.share({ title, text: comeToRoom, url: this.invitation.url });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.warn('The link could not be shared', error);
      await this.copyLink();
    }
  }

  private async copyLink(): Promise<void> {
    if (!this.invitation) return;
    try {
      await navigator.clipboard.writeText(this.invitation.url);
      this.tell(this.messages.linkCopied);
      this.inviteNote = 'linkCopied';
    } catch (error) {
      console.warn('The link could not be copied', error);
      this.openInvitation('copyFailed');
      this.invite.selectLink();
    }
    this.refresh();
  }

  private openInvitation(note: keyof Messages | null): void {
    this.inviteNote = note;
    this.refresh();
    if (this.stage.screen !== 'invite') this.stage.open('invite');
  }

  private say(phrase: number): void {
    const { link } = this;
    if (!link || now() - this.saidAt < PHRASE_LASTS) return;
    this.saidAt = now();
    link.say({ phrase });
    this.hear(link.room.me, { phrase });
    this.room.hush(true);
    this.hud.hush(true);
    setTimeout(() => {
      this.room.hush(false);
      this.hud.hush(false);
    }, PHRASE_LASTS);
  }

  private hear(from: string, data: unknown): void {
    const phrase = phraseIn(data);
    if (phrase === null || !this.link?.mates.some(({ id }) => id === from)) return;
    this.bubbles.set(from, now() + PHRASE_LASTS);
    this.showPhrase(from, this.messages[PHRASES[phrase]]);
    setTimeout(() => {
      if (now() >= (this.bubbles.get(from) ?? 0)) this.showPhrase(from, '');
    }, PHRASE_LASTS + 50);
  }

  private showPhrase(from: string, text: string): void {
    this.room.showBubble(from, text);
    const seat = this.link?.mates.find(({ id }) => id === from)?.seat;
    const place = this.taken?.seats.findIndex(({ room }) => room === seat) ?? -1;
    if (place >= 0 && (text === '' || this.outFor > 0)) this.stage.showBubble(place, text);
  }

  follow({ players }: MatchState, own: number, seconds: number): void {
    const { link, taken } = this;
    if (!link || !taken) return;
    this.followLine(link, seconds);
    if (players[own].mode !== 'out') return;
    this.outFor += seconds;
    this.runners = players.flatMap(({ mode }, seat) => (seat === own || mode === 'out' ? [] : [seat]));
    if (this.outFor < WATCHES_AFTER) return;
    if (this.watched === null || !this.runners.includes(this.watched)) this.watch(this.runners.find((seat) => taken.seats[seat].room !== null) ?? this.runners.at(0) ?? null);
    else this.showWatched();
  }

  private followLine({ line, status }: OnlineRoom, seconds: number): void {
    const isCut = line === 'lost' || status === 'reconnecting';
    this.cutFor = isCut ? this.cutFor + seconds : 0;
    if (this.cutFor > GIVES_UP_AFTER) this.hud.showLine('failed');
    else if (this.cutFor > CUT_SHOWS_AFTER) this.hud.showLine('returning');
    else if (status === 'catchingUp') this.hud.showLine('catchingUp');
    else this.hud.showLine(isCut || line === 'weak' ? 'weak' : null);
  }

  turnTo(step: number): void {
    const place = this.watched === null ? -1 : this.runners.indexOf(this.watched);
    if (place < 0) return;
    this.watch(this.runners[(place + step + this.runners.length) % this.runners.length]);
  }

  private watch(seat: number | null): void {
    if (seat !== null && seat !== this.watched) this.stage.watch(seat);
    this.watched = seat;
    this.showWatched();
  }

  private showWatched(): void {
    const seat = this.watched === null ? undefined : this.taken?.seats[this.watched];
    this.hud.showWatched(this.watched !== null && seat ? { seat: this.watched, name: seat.name ?? PEOPLE[seat.character].name, others: this.runners.length - 1 } : null);
  }

  refresh(): void {
    const { profile } = this.store;
    const { language } = profile.settings;
    const { character, outfits } = profile;
    this.entry.show({ name: this.name, character: PEOPLE[character].name, access: this.access, isConnecting: this.isConnecting, problem: this.problem }, this.messages);
    if (this.stage.screen === 'entry') this.stage.showPortrait(this.entry.portrait, { id: character, outfit: outfits[character] });
    this.roomRace.showRoom(this.options, profile.settings);
    this.invite.show(this.invitation?.url ?? '', this.invitation?.qr ?? '', this.inviteNote ? this.messages[this.inviteNote] : '');
    const { link } = this;
    if (!link) return;
    const { mates } = link;
    this.room.show(this.modelOf(link, mates), language, (image, id) => {
      const mine = mates.find((mate) => mate.id === id)?.mine;
      if (mine && this.stage.screen === 'room') this.stage.showPortrait(image, { id: mine.character, outfit: mine.outfit });
    });
  }

  private modelOf(link: OnlineRoom, mates: readonly Mate[]): RoomModel {
    const names = namesOf(mates);
    const people = inOrder(mates).map(({ id, mine, isMe, isHost, online, role }): RoomRow => ({
      id,
      name: names.get(id) || this.messages.connecting,
      character: mine ? PEOPLE[mine.character].name : '',
      isMe,
      isHost,
      isReady: isMe ? this.mine.isReady : mine?.isReady === true,
      isOnline: online,
      canRemove: link.isOwner && role !== 'owner',
    }));
    const machines = Array.from({ length: machinesFor(this.options, people.length) }, (): RoomRow => 'machine');
    const isOther = this.isOtherVersion(link);
    const others = racersOf(mates).filter(({ isMe }) => !isMe);
    const hostMain = others.length > 0 && !others.every(({ mine }) => mine?.isReady) ? 'startAnyway' : 'start';
    return {
      rows: [...people, ...machines],
      options: this.options,
      canChoose: link.isHost && link.isOnline,
      canInvite: this.invitation !== null,
      canShare: 'share' in navigator,
      linkNote: this.linkNote,
      main: isOther ? 'update' : link.isHost ? hostMain : this.mine.isReady ? 'notYet' : 'imReady',
      isBlocked: !isOther && (!link.isOnline || (link.isHost && !this.canCall(link))),
      status: this.statusOf(link, names, isOther),
    };
  }

  private statusOf(link: OnlineRoom, names: ReadonlyMap<string, string>, isOther: boolean): string {
    const { messages } = this;
    if (!link.isOnline) return messages.noLine;
    if (this.news && now() < this.news.until) return this.news.text;
    if (isOther) return messages.otherVersion;
    if (this.isBusyRacing(link)) return link.race && link.ownSeatIn(link.race) === null ? messages.inNextRace : messages.stillRacing;
    if (racersOf(link.mates).length < LEAST_PEOPLE) return messages.needFriends;
    return link.isHost ? '' : fill(messages.waitingForHost, { name: names.get(link.room.host) ?? '' });
  }
}
