import { PEOPLE, type PersonId, PERSON_IDS } from '../characters/people';
import type { Outfit } from '../characters/wardrobe/pieces';
import { playPress } from '../audio/eventSounds';
import { GameAudio } from '../audio/GameAudio';
import type { FreeScene, GameView, MatchSetup } from '../game/contract';
import { formatTime } from '../i18n/format';
import { mapText } from '../i18n/maps';
import { MESSAGES, type Messages } from '../i18n/messages';
import { NEIGHBOUR_IDS } from '../i18n/neighbours';
import { personText } from '../i18n/people';
import type { MenuCommand } from '../input/controls';
import { FreshPresses } from '../input/FreshPresses';
import { gamepadFamily, gamepadName, labelsInUse } from '../input/gamepadNames';
import type { ConnectedPad } from '../input/Gamepads';
import { InputHub } from '../input/InputHub';
import type { OnlineAccess } from '../net/trebello';
import { shownAs } from '../render/maps';
import { castFor } from '../sim/cast';
import { IDLE_INPUT, phaseOf, standingsOf } from '../sim/match';
import { PLAYABLE_MAPS } from '../sim/maps';
import { stepsTo } from '../sim/maze/distances';
import { cellAt } from '../sim/space';
import { isOverBasket } from '../sim/tricks/baskets';
import { fairOf } from '../sim/tricks/fair';
import type { ItemId } from '../sim/tricks/types';
import { TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, SimEvent } from '../sim/types';
import { MAP_CHOICES, type ProfileStore, type Settings } from '../storage/profile';
import { element } from '../ui/dom';
import { Hud, NEAR_EXIT_CELLS } from '../ui/Hud';
import { isWriting, runCommand } from '../ui/navigate';
import { padKey } from '../ui/padLabels';
import { Portraits } from '../ui/Portraits';
import { CharacterScreen } from '../ui/screens/CharacterScreen';
import { GamepadScreen } from '../ui/screens/GamepadScreen';
import { GuideScreen } from '../ui/screens/GuideScreen';
import { HomeScreen } from '../ui/screens/HomeScreen';
import { LoadingScreen } from '../ui/screens/LoadingScreen';
import { LostScreen } from '../ui/screens/LostScreen';
import { PauseScreen } from '../ui/screens/PauseScreen';
import { RaceScreen, rivalsText } from '../ui/screens/RaceScreen';
import { type Outcome, ResultsScreen } from '../ui/screens/ResultsScreen';
import { SettingsScreen } from '../ui/screens/SettingsScreen';
import { type Hands, TouchControls } from '../ui/TouchControls';
import { Commentary } from './Commentary';
import { groundAhead, hazardsAround, helpersAround, isDodgedByBraking, meaningOfUse, type UseMeaning } from './neighbourhood';
import { OnlinePlay, type OnlineScreen } from './OnlinePlay';
import { randomOutfit, type Slot, withPiece } from './outfits';
import { freshSeed, pickMap, planMatch } from './plan';
import { ScreenStack } from './ScreenStack';
import { Soundscape } from './Soundscape';

type ScreenId = 'home' | 'character' | 'race' | 'guide' | 'settings' | 'gamepad' | 'loading' | 'pause' | 'results' | 'lost' | OnlineScreen;

const SHORTEST_LOADING = 1600;
const RESULTS_DELAY = 1.8;
const RESULTS_GUARD = 0.6;
const LONGEST_FRAME = 0.1;
const HELP_TICKS = 4 * TICK_RATE;
const HINT_REACH = 6.5;
const MENU_KEYS: Readonly<Record<string, MenuCommand>> = { ArrowUp: 'up', ArrowDown: 'down' };
const WATCH_KEYS: Readonly<Record<string, MenuCommand>> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const GULL_HINT = 'lambona';
const SLIDE_HINTS = ['slide-1', 'slide-2', 'slide-3'];
const SPEAKERS = ['quico', 'herminia'];
const BLOWS: Readonly<Partial<Record<SimEvent['type'], number>>> = { stun: 60, caught: 40, shove: 60, reel: 110, bite: 110, chaserWakes: 30, trick: 60 };

const canTakeFocus = (): boolean => window.self === window.top || navigator.userActivation?.hasBeenActive !== false;

export class Shell {
  private readonly hub = new InputHub();
  private readonly audio = new GameAudio();
  private readonly sound = new Soundscape(this.audio);
  private readonly portraits = new Portraits();
  private readonly stack = new ScreenStack<ScreenId>();
  private readonly hud: Hud;
  private readonly touch = new TouchControls(this.hub);
  private readonly home: HomeScreen;
  private readonly character: CharacterScreen;
  private readonly race: RaceScreen;
  private readonly guide: GuideScreen;
  private readonly settingsScreen: SettingsScreen;
  private readonly gamepad: GamepadScreen;
  private readonly loading: LoadingScreen;
  private readonly pauseScreen: PauseScreen;
  private readonly results: ResultsScreen;
  private readonly lost = new LostScreen(() => location.reload());
  private readonly online: OnlinePlay | null;
  private readonly screens: Partial<Record<ScreenId, HTMLElement>>;
  private readonly openers = new Map<ScreenId, HTMLElement>();
  private readonly commentary: Commentary;
  private readonly presses = new FreshPresses();
  private readonly calmQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  private readonly tallQuery = window.matchMedia('(orientation: portrait)');
  private readonly turnedDown = new Set<string>();
  private setup: MatchSetup | null = null;
  private names: string[] = [];
  private stepsToExit: Int32Array | null = null;
  private last: { state: MatchState; level: Level } | null = null;
  private attempt = 0;
  private before = 0;
  private overFor = 0;
  private resultsFor = 0;
  private wasAccepting = true;
  private isRecord = false;
  private hasMoved = false;
  private mazeSeen: MatchSetup | null = null;
  private isKnownMaze = false;
  private hasLostFocus = false;
  private rivalNear = new Set<number>();
  private padsSeen = '';

  constructor(
    private readonly view: GameView,
    canvas: HTMLCanvasElement,
    private readonly overlay: HTMLElement,
    private readonly store: ProfileStore,
    access: OnlineAccess = 'none',
  ) {
    this.online = access === 'none' ? null : this.openOnline(access);
    this.commentary = new Commentary(this.settings.language, (seat) => this.names[seat]);
    this.hud = new Hud({ pause: () => this.pause(), skip: () => this.view.skipOverview(), results: () => this.openResults() }, this.online?.hud);
    this.home = new HomeScreen({
      play: () => this.playNew(),
      playWithFriends: () => this.open('entry'),
      openCharacter: () => this.open('character'),
      openRace: () => this.open('race'),
      openGuide: () => this.openGuide(),
      openSettings: () => this.open('settings'),
      setUpGamepad: () => this.setUpGamepad(this.hub.gamepads.stranger),
    }, this.online !== null);
    this.character = new CharacterScreen({
      choose: (person) => this.choosePerson(person),
      changePiece: (slot, step) => this.changePiece(slot, step),
      surprise: () => this.wear(randomOutfit({ seed: freshSeed() })),
      wearOwn: () => this.wear(PEOPLE[this.person].outfit),
      back: () => this.goBack(),
    });
    this.race = new RaceScreen({
      chooseMap: (map) => this.changeSettings({ map }),
      chooseDifficulty: (difficulty) => this.changeSettings({ difficulty }),
      chooseRivals: (rivals) => this.changeSettings({ rivals }),
      chooseLastCall: (lastCall) => this.changeSettings({ lastCall }),
      play: () => this.playNew(),
      back: () => this.goBack(),
    });
    this.guide = new GuideScreen(() => this.goBack());
    this.guide.onNeighbours = () => this.showNeighbours();
    this.settingsScreen = new SettingsScreen({
      change: (change) => this.changeSettings(change),
      setUpGamepad: () => this.setUpGamepad(this.hub.gamepads.stranger ?? this.hub.gamepads.inHand),
      toggleFullscreen: () => this.toggleFullscreen(),
      back: () => this.goBack(),
    });
    this.gamepad = new GamepadScreen({ save: (bindings) => this.saveBindings(bindings), close: () => this.goBack() });
    this.loading = new LoadingScreen({ retry: () => this.loadAgain(), menu: () => this.leaveRace() });
    this.pauseScreen = new PauseScreen({
      resume: () => this.resume(),
      restart: () => this.playAgain(),
      chooseHands: (hands) => this.changeSettings({ hands }),
      openGuide: () => this.openGuide(),
      openSettings: () => this.open('settings'),
      quit: () => this.leaveRace(),
    });
    this.results = new ResultsScreen({
      rematch: () => (this.isOnline ? this.online?.goToRoom(true) : this.playNew()),
      sameMaze: () => this.playAgain(),
      change: () => this.change(),
      menu: () => (this.isOnline ? this.online?.leaveRoom() : this.goHome()),
    });
    this.screens = {
      home: this.home.root,
      character: this.character.root,
      race: this.race.root,
      guide: this.guide.root,
      settings: this.settingsScreen.root,
      gamepad: this.gamepad.root,
      loading: this.loading.root,
      pause: this.pauseScreen.root,
      results: this.results.root,
      lost: this.lost.root,
      entry: this.online?.entry.root,
      room: this.online?.room.root,
      roomRace: this.online?.roomRace.root,
      invite: this.online?.invite.root,
    };
    overlay.append(this.touch.root, this.hud.root, ...Object.values(this.screens).filter((root) => root !== undefined));
    this.listen(canvas);
  }

  start(): void {
    this.view.onEvents((events, state, level) => this.hear(events, state, level));
    this.view.onFrame((state, level) => this.follow(state, level));
    if (!this.store.save()) this.home.warnUnsaved();
    this.applySettings();
    this.goHome();
    this.online?.arrive();
    requestAnimationFrame((now) => this.run(now));
  }

  private openOnline(access: OnlineAccess): OnlinePlay {
    const { stack } = this;
    return new OnlinePlay(access, this.store, {
      get screen() {
        return stack.current;
      },
      visit: (...screens) => {
        this.stack.reset(...screens);
        this.show();
      },
      open: (screen) => this.open(screen),
      close: () => this.goBack(),
      load: (setup) => this.load(setup),
      waitForOthers: () => this.loading.waitForOthers(),
      begin: () => this.begin(),
      leaveRace: () => this.dropRace(),
      watch: (seat) => this.view.watch(seat),
      showPortrait: (image, { id, outfit }) => this.portraits.show(image, { id, outfit, framing: 'face' }),
      showBubble: (seat, text) => this.hud.showBubble(seat, text),
    });
  }

  private get isOnline(): boolean {
    return this.setup?.link !== undefined;
  }

  private get settings(): Settings {
    return this.store.profile.settings;
  }

  private get messages(): Messages {
    return MESSAGES[this.settings.language];
  }

  private get person(): PersonId {
    return this.store.profile.character;
  }

  private get outfit(): Outfit {
    return this.store.profile.outfits[this.person];
  }

  private get own(): number {
    return this.setup?.own ?? 0;
  }

  private get isRacing(): boolean {
    return this.stack.current === null && this.setup !== null;
  }

  private get isOut(): boolean {
    return this.last?.state.players[this.own].mode === 'out';
  }

  private get isCalm(): boolean {
    const { motion } = this.settings;
    return motion === 'calm' || (motion === 'auto' && this.calmQuery.matches);
  }

  private get hands(): Hands {
    const { hands } = this.settings;
    return hands === 'auto' ? (this.tallQuery.matches ? 'one' : 'two') : hands;
  }

  private listen(canvas: HTMLCanvasElement): void {
    window.addEventListener('blur', () => {
      this.hasLostFocus = true;
      this.stepAway();
    });
    window.addEventListener('focus', () => {
      this.hasLostFocus = false;
      this.comeBack();
    });
    document.addEventListener('visibilitychange', () => {
      this.audio.setAway(document.hidden);
      if (document.hidden) this.stepAway();
      else this.comeBack();
    });
    document.addEventListener('fullscreenchange', () => this.showScreenState());
    canvas.addEventListener('webglcontextlost', () => this.loseGraphics());
    this.hub.onGamepadLost = () => this.pause(this.messages.gamepadLost);
    this.hub.gamepads.bindingsFor = (id) => this.store.bindingsFor(id);
    this.hub.gamepads.onStrangerPress = () => this.greetStranger();
    this.hub.onDevice = () => this.showDevice();
    if (window.matchMedia('(pointer: coarse)').matches) this.hub.use('touch');
    for (const type of ['pointerup', 'keydown'] as const) window.addEventListener(type, () => this.audio.unlock());
    window.addEventListener('keydown', (event) => this.onKey(event));
    window.addEventListener('keyup', (event) => this.dropStalePress(event));
    this.overlay.addEventListener('click', (event) => {
      if (event.target instanceof Element && event.target.closest('button')) playPress(this.audio);
    });
    this.calmQuery.addEventListener('change', () => this.applySettings());
    this.tallQuery.addEventListener('change', () => this.applySettings());
    window.addEventListener('resize', () => {
      this.view.resize();
      this.showCovered();
    });
    new ResizeObserver(() => this.poseCharacter()).observe(this.character.stage);
    this.watchFreeArea('backdrop', this.home.gap);
    this.watchFreeArea('overview', this.hud.mapArea);
    this.watchFreeArea('race', this.hud.safeArea);
    this.touch.onStick = () => this.showCovered();
    this.hud.onNotice = () => this.showCovered();
    const covers = new ResizeObserver(() => this.showCovered());
    for (const node of [this.hud.root, ...this.hud.covers, ...this.touch.covers]) covers.observe(node);
  }

  private stepAway(): void {
    if (!this.isOnline) this.pause();
    else if (this.isRacing) {
      this.hub.release();
      this.view.setPaused(true);
    }
  }

  private comeBack(): void {
    if (this.isOnline && this.isRacing && !document.hidden && !this.hasLostFocus) this.view.setPaused(false);
  }

  private showCovered(): void {
    const areas = [...this.hud.covers, ...this.touch.covers].map((node) => node.getBoundingClientRect());
    this.view.setCovered(areas.filter(({ width, height }) => width > 0 && height > 0));
  }

  private watchFreeArea(scene: FreeScene, gap: HTMLElement): void {
    new ResizeObserver(() => {
      const area = gap.getBoundingClientRect();
      if (area.width > 0 && area.height > 0) this.view.setFreeArea(scene, area);
    }).observe(gap);
  }

  private dropStalePress(event: KeyboardEvent): boolean {
    if (this.stack.current !== 'results' || !this.presses.isStale(event, this.resultsFor < RESULTS_GUARD)) return false;
    event.preventDefault();
    return true;
  }

  private onKey(event: KeyboardEvent): void {
    if (this.dropStalePress(event)) return;
    if (event.isComposing || isWriting(event) || (event.repeat && !MENU_KEYS[event.code])) return;
    const isPausing = event.code === 'KeyP' && (this.isRacing || this.stack.current === 'pause');
    if (event.code === 'Escape' || isPausing) {
      event.preventDefault();
      this.goBack();
      return;
    }
    if (this.isRacing && event.code === 'Enter' && document.activeElement === document.body) {
      if (this.isOut) {
        event.preventDefault();
        this.openResults();
        return;
      }
      this.view.skipOverview();
    }
    if (this.isWatching && WATCH_KEYS[event.code]) {
      this.command(WATCH_KEYS[event.code]);
      return;
    }
    const command = MENU_KEYS[event.code];
    if (!command || this.isRacing) return;
    event.preventDefault();
    this.command(command);
  }

  private get isWatching(): boolean {
    return this.isOnline && this.isRacing && this.isOut;
  }

  private command(command: MenuCommand): void {
    const { current } = this.stack;
    if (command === 'back') this.goBack();
    else if (command === 'pause') {
      if (this.isRacing || current === 'pause') this.goBack();
    } else if (current !== null) runCommand(this.screens[current]!, command);
    else if (this.isWatching && (command === 'left' || command === 'right')) this.online?.turnTo(command === 'left' ? -1 : 1);
    else if (this.isWatching && (command !== 'accept' || this.hud.afterRace.contains(document.activeElement))) runCommand(this.hud.afterRace, command);
    else if (command === 'accept' && this.isOut) this.openResults();
  }

  private open(id: ScreenId): void {
    const opener = document.activeElement;
    if (opener instanceof HTMLElement) this.openers.set(id, opener);
    this.stack.push(id);
    if (id === 'race') this.race.retryPostcard();
    this.show();
  }

  private goBack(): void {
    const { current } = this.stack;
    if (current === null) this.pause();
    else if (current === 'room') this.online?.leaveRoom();
    else if (current === 'pause') this.resume();
    else {
      const closed = this.stack.pop();
      if (closed) this.leave(closed);
      else if (current === 'loading' || current === 'results') this.leaveRace();
    }
  }

  private leave(closed: ScreenId): void {
    if (closed === 'gamepad') this.leaveGamepadSetup();
    if (closed === 'entry') this.online?.cancelEntry();
    this.show();
    if (closed === 'character') {
      this.view.showBackdrop();
      this.online?.noteLook();
    }
    const opener = this.openers.get(closed);
    if (opener?.isConnected && opener.offsetParent !== null) opener.focus({ preventScroll: true });
  }

  private show(): void {
    const { current } = this.stack;
    for (const [id, root] of Object.entries(this.screens)) if (root) root.hidden = id !== current;
    this.overlay.dataset.screen = current ?? 'playing';
    this.overlay.classList.toggle('over-race', this.setup !== null);
    this.hud.show(this.isRacing);
    this.refreshTexts();
    this.online?.refresh();
    this.audio.setMood(this.isRacing ? 'race' : this.setup === null || current === 'results' || current === 'room' ? 'menu' : 'silent');
    if (current === null) {
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
      return;
    }
    this.hub.playing = false;
    this.sound.stopWhistle();
    this.touch.show(false);
    this.view.setInput(IDLE_INPUT);
    const entry = this.screens[current]!.querySelector<HTMLElement>('.primary:not([hidden])');
    if (entry && entry.offsetParent !== null && canTakeFocus()) entry.focus({ preventScroll: true });
    if (current === 'character') this.poseCharacter();
  }

  private goHome(): void {
    this.dropRace();
    this.stack.reset('home');
    this.show();
  }

  private dropRace(): void {
    this.attempt++;
    this.setup = null;
    this.last = null;
    this.results.close();
    this.view.setPaused(true);
    this.view.showBackdrop();
  }

  private leaveRace(): void {
    if (this.isOnline) this.online?.goToRoom();
    else this.goHome();
  }

  private loadAgain(): void {
    if (this.isOnline) this.online?.loadAgain();
    else this.playAnotherMaze();
  }

  private change(): void {
    this.goHome();
    if (canTakeFocus()) this.home.raceCard.focus({ preventScroll: true });
    this.open('race');
    if (canTakeFocus()) this.race.focusMap();
  }

  private openGuide(): void {
    const { inHand } = this.hub.gamepads;
    this.guide.open(this.hub.inUse, inHand && { family: gamepadFamily(inHand.id), bindings: this.hub.gamepads.bindingsOf(inHand) });
    this.open('guide');
  }

  private showNeighbours(): void {
    for (const id of NEIGHBOUR_IDS) this.portraits.show(this.guide.portraits[id], { id, framing: 'face' });
  }

  private playNew(): void {
    const { map, difficulty } = this.settings;
    const place = pickMap(map, this.mazeSeen?.map ?? null);
    void this.play(planMatch(this.store.profile, place, freshSeed(), this.store.takeRound(difficulty, place)));
  }

  private playAgain(): void {
    if (this.setup) void this.play(this.setup);
  }

  private playAnotherMaze(): void {
    if (this.setup) void this.play({ ...this.setup, seed: freshSeed() });
  }

  private async play(setup: MatchSetup): Promise<void> {
    if (await this.load(setup)) this.begin();
  }

  private async load(setup: MatchSetup): Promise<boolean> {
    const attempt = ++this.attempt;
    this.setup = setup;
    this.last = null;
    this.stepsToExit = null;
    this.results.close();
    this.names = setup.seats.map(({ character, name }) => name ?? PEOPLE[character as PersonId].name);
    this.hud.begin(this.names, this.own, setup.link ? setup.seats.map(({ skill }) => skill === null) : null);
    setup.seats.forEach(({ character, outfit }, seat) => this.portraits.show(this.hud.images[seat], { id: character, outfit, framing: 'face' }));
    const fair = this.fairOf(setup);
    this.pauseScreen.offer(fair, this.isOnline);
    this.loading.begin(setup.map, castFor(setup.difficulty, setup.round, setup.map).map((kind) => shownAs(setup.map, kind)), fair, (image, id) => this.portraits.show(image, { id, framing: 'face' }));
    for (const id of SPEAKERS) this.portraits.show(element('img'), { id, framing: 'face' });
    this.view.setPaused(true);
    this.stack.reset('loading');
    this.show();
    try {
      await Promise.all([
        this.view.prepare(setup, (share) => {
          if (attempt === this.attempt) this.loading.progress(share);
        }),
        new Promise((resolve) => setTimeout(resolve, SHORTEST_LOADING)),
      ]);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false;
      console.error('The match could not be prepared', error);
      if (attempt === this.attempt) this.loading.fail();
      return false;
    }
    return attempt === this.attempt;
  }

  private fairOf(setup: MatchSetup): ItemId[] {
    return setup.rules.items ? fairOf(setup) : [];
  }

  private begin(): void {
    this.portraits.rest();
    this.commentary.begin(this.own);
    this.sound.begin(this.own);
    this.hub.own = this.own;
    this.hub.release();
    this.overFor = 0;
    this.hasMoved = false;
    this.isRecord = false;
    this.isKnownMaze = this.mazeSeen === this.setup;
    this.mazeSeen = this.setup;
    this.rivalNear = new Set();
    this.wasAccepting = true;
    this.stack.reset();
    this.view.start();
    this.show();
    if (document.hidden || this.hasLostFocus) this.stepAway();
  }

  private pause(reason = ''): void {
    if (!this.isRacing) return;
    this.hub.release();
    this.view.setPaused(true);
    this.pauseScreen.explain(reason || (this.isOnline ? this.messages.raceGoesOn : ''));
    this.stack.reset('pause');
    this.show();
  }

  private resume(): void {
    this.portraits.rest();
    this.hub.release();
    this.wasAccepting = true;
    this.stack.reset();
    this.view.setPaused(false);
    this.show();
  }

  private loseGraphics(): void {
    this.attempt++;
    this.view.setPaused(true);
    this.stack.reset('lost');
    this.show();
  }

  private openResults(): void {
    if (!this.last || !this.isRacing) return;
    this.resultsFor = 0;
    this.presses.forget();
    this.stack.reset('results');
    this.show();
    const outcome = this.outcomeOf(this.last.state, this.last.level);
    this.portraits.show(this.results.speaker, { id: this.speakerOf(outcome), framing: 'face' });
    this.results.show(outcome, this.isCalm);
  }

  private speakerOf({ standings }: Outcome): string {
    const [first] = standings;
    return first.player === this.own && first.finishedAt !== null ? 'quico' : 'herminia';
  }

  private outcomeOf(state: MatchState, level: Level): Outcome {
    return { standings: standingsOf(level, state), level, state, names: this.names, own: this.own, isRecord: this.isRecord, isKnownMaze: this.isKnownMaze, isOnline: this.isOnline };
  }

  private run(now: number): void {
    requestAnimationFrame((next) => this.run(next));
    const seconds = Math.min(LONGEST_FRAME, (now - this.before) / 1000);
    this.before = now;
    const commands = this.hub.menuCommands();
    this.watchGamepads(seconds);
    if (this.stack.current === 'results') this.resultsFor += seconds;
    const isGuarded = this.stack.current === 'results' && this.resultsFor < RESULTS_GUARD;
    if (this.stack.current !== 'gamepad' && !isGuarded) {
      for (const command of commands) this.command(command);
      if (commands.length > 0) this.audio.unlock();
    }
    if (this.isRacing) {
      this.hud.pass(seconds);
      if (this.isOnline && this.last) this.online?.follow(this.last.state, this.own, seconds);
      if (this.last?.state.over) {
        this.overFor += seconds;
        if (this.overFor > RESULTS_DELAY) this.openResults();
      }
    } else this.audio.update();
  }

  private follow(state: MatchState, level: Level): void {
    this.last = { state, level };
    if (!this.isRacing) return;
    const player = state.players[this.own];
    const phase = phaseOf(state);
    const isPlaying = player.mode !== 'out' && phase !== 'over';
    this.hub.playing = isPlaying;
    this.hub.follow(level, state);
    const input = this.hub.playInput();
    this.view.setInput(isPlaying ? input : IDLE_INPUT);
    if (phase === 'overview' && input.jump && !this.wasAccepting) this.view.skipOverview();
    this.wasAccepting = input.jump;
    this.touch.show(this.hub.touching && isPlaying && phase !== 'overview');
    this.hasMoved ||= phase === 'race' && (input.x !== 0 || input.z !== 0 || input.jump);
    this.hud.teach(phase === 'overview' || this.hasMoved || !isPlaying || state.tick >= HELP_TICKS ? null : this.controlsHelp());
    const meaning = meaningOfUse(level, state, player);
    this.touch.mean(meaning, this.messages);
    const showsKeys = isPlaying && !this.hub.touching;
    this.hud.ask(meaning, showsKeys ? this.keyFor('act', 'E') : null, showsKeys ? this.keyFor('item', 'Q') : null);
    this.stepsToExit ??= stepsTo({ size: level.size, open: level.passages }, level.exits.map(({ cell }) => cell));
    const steps = this.stepsToExit;
    const stepsLeft = state.players.map(({ x, z }) => steps[cellAt(level.size, x, z)] ?? Infinity);
    this.hud.drive(this.setup?.link?.drivers ?? []);
    this.hud.update(level, state, stepsLeft);
    this.sound.follow(state, level);
    if (phase !== 'race' || !isPlaying) return;
    this.watchRivals(state, level, stepsLeft);
    this.teach(state, level);
    this.teachTricks(state, level, meaning);
  }

  private keyFor(action: 'act' | 'item', key: string): HTMLElement | null {
    const { inHand } = this.hub.gamepads;
    if (this.hub.inUse !== 'gamepad' || !inHand) return element('kbd', {}, key);
    const [label] = labelsInUse(gamepadFamily(inHand.id), this.hub.gamepads.bindingsOf(inHand), action);
    if (label) return padKey(label, this.messages);
    return action === 'act' ? element('kbd', {}, key) : null;
  }

  private watchRivals(state: MatchState, level: Level, stepsLeft: readonly number[]): void {
    state.players.forEach(({ mode }, seat) => {
      if (seat === this.own || mode === 'out' || stepsLeft[seat] > NEAR_EXIT_CELLS || this.rivalNear.has(seat)) return;
      if (this.rivalNear.size === 0) this.hud.say(this.commentary.rivalNear(level));
      this.rivalNear.add(seat);
      this.sound.ring(level);
    });
  }

  private teach(state: MatchState, level: Level): void {
    if (!this.hud.isQuiet) return;
    const player = state.players[this.own];
    const near = hazardsAround(level, state, player, HINT_REACH)
      .filter(({ isAbout }) => isAbout)
      .sort((a, b) => a.distance - b.distance)
      .map(({ kind }) => kind);
    for (const kind of [...near, ...helpersAround(level, player, HINT_REACH)]) {
      const notice = this.commentary.hint(kind);
      if (!notice || !this.store.noteHint(kind)) continue;
      this.hud.say(notice);
      return;
    }
    const ground = groundAhead(level, player);
    if (ground && this.store.noteHint(ground)) this.hud.say(this.commentary.groundHint(ground));
  }

  private teachTricks(state: MatchState, level: Level, meaning: UseMeaning): void {
    if (state.tricks === null || !this.hud.isQuiet) return;
    if (meaning === 'slap' && this.store.noteHint('slap')) this.hud.say(this.commentary.itemHelp('slap'));
    const player = state.players[this.own];
    const passesOne = state.tricks.baskets.some((basket) => !basket.openedBy.includes(this.own) && isOverBasket(level, player, basket));
    if (player.item !== null && passesOne && this.store.noteHint('handsFull')) this.hud.say(this.commentary.handsFull());
  }

  private controlsHelp(): string {
    const { messages } = this;
    const { inUse: device, gamepads } = this.hub;
    if (device === 'touch') return this.hands === 'one' ? messages.oneHandNote : messages.twoHandsNote;
    const move = device === 'gamepad' ? messages.padAny : messages.arrows;
    const [label] = gamepads.inHand ? labelsInUse(gamepadFamily(gamepads.inHand.id), gamepads.bindingsOf(gamepads.inHand), 'jump') : [];
    const onPad = label && ('text' in label ? label.text : messages[label.shape]);
    const jump = device === 'gamepad' ? onPad : messages.space;
    return [`${messages.move}: ${move}.`, ...(jump ? [`${messages.jump}: ${jump}.`] : [])].join(' ');
  }

  private hear(events: readonly SimEvent[], state: MatchState, level: Level): void {
    if (!this.setup) return;
    this.last = { state, level };
    for (const event of events) {
      if (this.isRacing) this.sound.hear(event, level);
      if (event.type === 'finish' && event.player === this.own) this.noteTime(state);
      const notice = this.isRacing && event.type === 'basket' && event.player === this.own && this.store.noteItemHint(event.item) ? this.commentary.itemHelp(event.item) : this.commentary.read(event, state, level);
      if (notice && this.isRacing) this.hud.say(notice);
      if (event.type === 'slideStarts' && event.player === this.own && this.isRacing && SLIDE_HINTS.some((hint) => this.store.noteHint(hint))) this.hud.say(this.commentary.slideHelp(event.slide, level));
      if (event.type === 'gullFixes' && event.player === this.own && this.isRacing && isDodgedByBraking(state, this.own) && this.store.noteHint(GULL_HINT)) this.hud.say(this.commentary.gullWarning());
      const blow = BLOWS[event.type];
      if (blow && this.isRacing && 'player' in event && event.player === this.own) this.shake(blow);
    }
    const isShown = this.stack.current === 'results';
    if (isShown && events.some(({ type }) => type === 'finish' || type === 'over')) this.results.update(this.outcomeOf(state, level));
  }

  private noteTime(state: MatchState): void {
    const { finishedAt } = state.players[this.own];
    if (finishedAt === null || !this.setup || this.setup.link || this.isKnownMaze) return;
    this.isRecord = this.store.addTime(this.setup.difficulty, finishedAt / TICK_RATE, this.setup.map, this.setup.rules.slaps || this.setup.rules.items);
  }

  private shake(milliseconds: number): void {
    if (!this.settings.vibration) return;
    if (this.hub.touching && 'vibrate' in navigator) navigator.vibrate(milliseconds);
    const { inHand } = this.hub.gamepads;
    if (this.hub.inUse !== 'gamepad' || !inHand) return;
    const { vibrationActuator } = navigator.getGamepads()[inHand.index] ?? {};
    vibrationActuator
      ?.playEffect('dual-rumble', { duration: milliseconds * 2, strongMagnitude: 0.6, weakMagnitude: 0.4 })
      .catch((error: unknown) => console.warn('The gamepad could not vibrate', error));
  }

  private choosePerson(person: PersonId): void {
    this.store.profile.character = person;
    this.saveLook();
  }

  private changePiece(slot: Slot, step: number): void {
    this.wear(withPiece(this.outfit, slot, step));
  }

  private wear(outfit: Outfit): void {
    this.store.profile.outfits[this.person] = { ...outfit };
    this.saveLook();
  }

  private saveLook(): void {
    this.store.save();
    this.refreshTexts();
    this.poseCharacter();
  }

  private poseCharacter(): void {
    if (this.stack.current !== 'character') return;
    this.view.showCharacter(this.person, this.outfit, this.character.stage.getBoundingClientRect());
  }

  private changeSettings(change: Partial<Settings>): void {
    Object.assign(this.settings, change);
    this.store.save();
    this.applySettings();
  }

  private applySettings(): void {
    const { settings, isCalm } = this;
    this.audio.setLevels(settings.effects, settings.music, settings.muted);
    this.view.setReducedMotion(isCalm);
    this.overlay.dataset.motion = isCalm ? 'calm' : 'full';
    this.touch.arrange(this.hands, settings.leftHanded);
    document.documentElement.lang = settings.language;
    this.commentary.language = settings.language;
    this.translate();
    this.showDevice();
    this.showScreenState();
  }

  private translate(): void {
    const { language } = this.settings;
    const { messages } = this;
    document.title = messages.title;
    for (const screen of [this.home, this.race, this.settingsScreen, this.gamepad, this.lost]) screen.translate(messages);
    for (const screen of [this.character, this.guide, this.loading, this.pauseScreen, this.results, this.hud]) screen.translate(language);
    this.touch.translate(messages);
    this.online?.translate();
    this.refreshTexts();
  }

  private refreshTexts(): void {
    const { messages, person, outfit, settings } = this;
    const { language, difficulty, rivals } = settings;
    const hasTricks = settings.slaps || settings.items;
    const map = MAP_CHOICES.includes(settings.map) ? settings.map : PLAYABLE_MAPS[0];
    const best = map === 'random' ? null : this.store.bestTime(difficulty, map, hasTricks);
    const bestText = best === null ? (hasTricks ? messages.noBestWithTricks : messages.noBest) : formatTime(best);
    this.home.show({
      name: PEOPLE[person].name,
      trade: personText(person, language).trade,
      map,
      mapName: mapText(map, language).name,
      race: [messages[difficulty], rivalsText(rivals, messages), ...(map === 'random' ? [] : [bestText])].join(' · '),
    });
    this.character.show(person, outfit, language);
    this.race.show({ ...settings, map }, (id) => this.store.bestTime(difficulty, id, hasTricks));
    this.pauseScreen.show(settings.hands);
    this.settingsScreen.show(settings, this.setup !== null);
    if (this.stack.current === 'home') this.portraits.show(this.home.portrait, { id: person, outfit, framing: 'face' });
    if (this.stack.current !== 'character') return;
    for (const id of PERSON_IDS) this.portraits.show(this.character.portraits[id], { id, outfit: this.store.profile.outfits[id], framing: 'face' });
  }

  private showDevice(): void {
    this.overlay.dataset.device = this.hub.inUse;
    this.overlay.dataset.hands = this.hands;
    this.overlay.dataset.side = this.settings.leftHanded ? 'left' : 'right';
  }

  private showScreenState(): void {
    this.settingsScreen.showScreen(document.fullscreenEnabled, document.fullscreenElement !== null);
  }

  private toggleFullscreen(): void {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    change.catch((error: unknown) => console.warn('The screen could not change', error));
  }

  private greetStranger(): void {
    const { stranger } = this.hub.gamepads;
    const { current } = this.stack;
    if (stranger && !this.turnedDown.has(stranger.id) && (current === 'home' || current === 'pause')) this.setUpGamepad(stranger);
  }

  private setUpGamepad(pad: ConnectedPad | null): void {
    if (!pad || this.stack.has('gamepad')) return;
    this.hub.gamepads.settingUp = pad.index;
    this.gamepad.begin(pad.id);
    this.open('gamepad');
  }

  private get padBeingSetUp(): ConnectedPad | null {
    const { gamepads } = this.hub;
    return gamepads.settingUp === null ? null : gamepads.find(gamepads.settingUp);
  }

  private saveBindings(bindings: Parameters<ProfileStore['saveBindings']>[1]): void {
    const pad = this.padBeingSetUp;
    if (pad) this.store.saveBindings(pad.id, bindings);
  }

  private leaveGamepadSetup(): void {
    const pad = this.padBeingSetUp;
    if (pad && !this.store.bindingsFor(pad.id)) this.turnedDown.add(pad.id);
    this.hub.gamepads.settingUp = null;
    this.hub.menuCommands();
    this.padsSeen = '';
  }

  private watchGamepads(seconds: number): void {
    if (this.stack.current === 'gamepad') {
      const pad = this.padBeingSetUp;
      if (pad) this.gamepad.update(pad, seconds);
      else this.goBack();
      return;
    }
    const { inHand, stranger } = this.hub.gamepads;
    const seen = JSON.stringify([inHand, stranger].map((pad) => pad && [pad.index, pad.id]));
    if (seen === this.padsSeen) return;
    this.padsSeen = seen;
    this.home.offerGamepad(stranger !== null);
    const known = stranger ?? inHand;
    this.settingsScreen.showGamepad(known && (gamepadName(known.id) || this.messages.gamepad));
  }
}
