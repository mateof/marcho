import { lookOf, type RoleId } from '../../characters/cast';
import type { BubbleId } from '../../i18n/bubbles';
import { lengthOf } from '../../sim/math';
import { centreX, centreZ } from '../../sim/space';
import type { HazardKind, HelperKind, Level, MatchState, Mover, SimEvent } from '../../sim/types';
import type { Helpers } from '../actors/Helpers';
import type { Place as Spot } from '../actors/Players';
import type { Vision } from '../core/Vision';
import { isOnTheRoad, poseOfHazard } from '../hazards/clock';
import { lookOf as lookOfMap, shoutFor, shownAs } from '../maps';
import { groundOf } from '../maze/ground';
import { zoneOfCell } from '../maze/zones';
import { lookInMap } from '../roles';
import { Bubbles, type SayOptions, type Speech } from './Bubbles';

const ADVICE_LASTS = 2.4;
const ROUTE_LASTS = 2.4;
const FISH_AFTER = 4;
const REPEATS_AFTER = 7;
const IMPATIENT = 0.5;
const UNTOUCHABLE = 3.6;
const ARROWS = ['→', '↓', '←', '↑'];
const HAS_SEEN_IT = 9.6;
const DAUGHTERS: readonly RoleId[] = ['maruxa', 'dorinda', 'carmina', 'pura'];
const ON_STAINS: Partial<Record<RoleId, BubbleId>> = { avelino: 'betterAim', chelo: 'notMyFish', remedios: 'notSugar', quico: 'isPaint', farruco: 'offKey' };
const TAGS: readonly BubbleId[] = ['onSale', 'price', 'frozen'];
const WARNINGS: Partial<Record<RoleId, BubbleId>> = { remedios: 'hotPeel', fuco: 'ropeTight', moncho: 'ladder', pintor: 'ladder', herminia: 'hey', percebes: 'scared' };
const COLLEAGUES: Partial<Record<RoleId, HazardKind | HelperKind>> = { anxo: 'farruco', carmina: 'balbina', pura: 'chelo', suso: 'fuco' };

type At = { x: number; z: number };

interface Moment {
  state: MatchState;
  places: readonly Spot[];
  movers: readonly Mover[];
}

export class Chatter {
  private readonly bubbles: Bubbles;
  private readonly saidAt = new Map<number, number>();
  private readonly passes = new Map<number, { since: number; hasSoldFish: boolean }>();
  private readonly fed = new Set<number>();
  private hasMetColleague = false;
  private isStainTold = false;
  private isSomeoneOut = false;
  private tagsShown = 0;
  private seconds = 0;
  private last: Moment | null = null;

  constructor(
    private readonly level: Level,
    private readonly own: RoleId,
    private readonly vision: Vision,
    private readonly helpers: Helpers,
    speech: Speech | null,
    private readonly seat = 0,
  ) {
    this.bubbles = new Bubbles(speech, groundOf(level));
  }

  get group(): Bubbles['group'] {
    return this.bubbles.group;
  }

  set isStill(isStill: boolean) {
    this.bubbles.isStill = isStill;
  }

  react(event: SimEvent, moment: Moment): void {
    this.last = moment;
    switch (event.type) {
      case 'chaserWakes':
        if (shownAs(this.level.map, this.level.chaser) === 'evaristo') this.sayAsChaser('havana');
        break;
      case 'shout':
        this.sayAsPlayer(shoutFor(this.level.map, this.level.chaser), event.player);
        break;
      case 'truceStarts':
        this.sayAsPlayer('playIt', event.player);
        break;
      case 'truceEnds':
        this.sayAsHelper('bestToCome', event.helper);
        break;
      case 'advice':
        this.advise(event.player, event.advice);
        break;
      case 'caught':
        if (this.roleOf(event.hazard) === 'herminia') this.sayAsHazard('whoseChild', event.hazard);
        break;
      case 'greet':
        this.sayAsHazard('offYouGo', event.hazard);
        break;
      case 'loaf':
        if (this.fed.has(event.player)) this.sayAsHazard('tooThin', event.hazard);
        this.fed.add(event.player);
        break;
      case 'stun':
      case 'reel':
        if (event.hazard !== null && this.roleOf(event.hazard) === 'lector') this.sayAsPlayer(TAGS[this.tagsShown++ % TAGS.length], event.player);
        break;
      case 'gesture':
        this.defendPeliqueiro(event.player);
        break;
      case 'finish':
        this.sayGoodbye(event.player);
        break;
    }
  }

  update(moment: Moment, seconds: number, delta: number): void {
    this.last = moment;
    this.seconds = seconds;
    const { tick, players } = moment.state;
    if (tick >= 0 && players[this.seat].mode !== 'out') {
      this.warn(moment.state);
      this.followChelo(moment);
      this.greetColleague(moment);
      this.tellStain(moment);
    }
    this.bubbles.update(delta);
  }

  private warn(state: MatchState): void {
    this.level.hazards.forEach((_, index) => {
      const role = this.roleOf(index);
      const id = role && WARNINGS[role];
      if (!id || this.seconds < (this.saidAt.get(index) ?? -Infinity) + REPEATS_AFTER || !this.isInSight(this.spotOf(index))) return;
      const { stage, progress } = poseOfHazard(this.level, state, index);
      if (stage !== 'warning' || (id === 'hey' && progress < IMPATIENT)) return;
      if (this.sayAsHazard(id, index, { isSmallTalk: true })) this.saidAt.set(index, this.seconds);
    });
  }

  private followChelo({ state, movers }: Moment): void {
    for (const mover of movers) {
      const { hazard } = mover;
      const { kind, track } = this.level.hazards[hazard];
      if (kind !== 'chelo' || track.length === 0) continue;
      if (!isOnTheRoad(mover, poseOfHazard(this.level, state, hazard))) {
        this.passes.delete(hazard);
        continue;
      }
      if (!this.isInSight(mover)) continue;
      const pass = this.passes.get(hazard);
      if (!pass) {
        const { place } = lookOfMap(this.level.map).zones[zoneOfCell(this.level, track[track.length - 1])];
        if (this.sayAsHazard('vanTo', hazard, { place, lasts: ROUTE_LASTS, isSmallTalk: true })) this.passes.set(hazard, { since: this.seconds, hasSoldFish: false });
      } else if (!pass.hasSoldFish && this.seconds > pass.since + FISH_AFTER) {
        pass.hasSoldFish = this.sayAsHazard('freshFish', hazard, { isSmallTalk: true });
      }
    }
  }

  private greetColleague({ state, movers }: Moment): void {
    const kind = COLLEAGUES[this.own];
    if (!kind || this.hasMetColleague) return;
    const helper = this.level.helpers.findIndex((known) => known.kind === kind);
    if (helper >= 0) {
      if (this.isInSight(this.helpers.actors[helper].holder.position)) this.hasMetColleague = this.sayAsHelper('colleague', helper, { isSmallTalk: true });
      return;
    }
    const hazard = this.level.hazards.findIndex(({ kind: known }, index) => {
      if (known !== kind || !this.isInSight(this.spotOf(index))) return false;
      const mover = movers.find((other) => other.hazard === index);
      return this.level.hazards[index].track.length === 0 || (mover !== undefined && isOnTheRoad(mover, poseOfHazard(this.level, state, index)));
    });
    if (hazard >= 0) this.hasMetColleague = this.sayAsHazard('colleague', hazard, { isSmallTalk: true });
  }

  private tellStain({ state, places }: Moment): void {
    if (this.isStainTold || state.players[this.seat].stainTicks === 0) return;
    const me = places[this.seat];
    const gapTo = ({ x, z }: At): number => lengthOf(x - me.x, z - me.z);
    const helpers = this.level.helpers.map(({ kind }, helper) => {
      const position = this.helpers.actors[helper]?.holder.position;
      return { role: kind as RoleId, gap: position ? gapTo(position) : Infinity, say: (id: BubbleId) => this.sayAsHelper(id, helper) };
    });
    const hazards = this.level.hazards.map(({ look }, hazard) => ({ role: this.witnessOf(hazard, look), gap: gapTo(this.spotOf(hazard)), say: (id: BubbleId) => this.sayAsHazard(id, hazard) }));
    const [witness] = [...helpers, ...hazards].filter(({ role, gap }) => gap < HAS_SEEN_IT && this.onStain(role)).sort((a, b) => a.gap - b.gap);
    const line = this.onStain(witness?.role);
    if (line) this.isStainTold = witness.say(line);
  }

  private witnessOf(hazard: number, look: number | undefined): RoleId | undefined {
    const role = this.roleOf(hazard);
    return role && lookOf(role, look);
  }

  private onStain(role: RoleId | undefined): BubbleId | undefined {
    if (role === 'herminia') return DAUGHTERS.includes(this.own) ? 'luckyDaughter' : 'luckySon';
    return role && ON_STAINS[role];
  }

  private advise(player: number, index: number): void {
    const advice = this.level.advice[index];
    if (!advice) return;
    this.sayAsHelper(advice.isSure ? 'adviceSure' : 'adviceDoubt', advice.helper, {
      lasts: ADVICE_LASTS,
      isHeld: () => this.last?.state.players[player].adviceHeard === index,
      arrow: ARROWS[advice.points],
    });
  }

  private sayGoodbye(player: number): void {
    this.sayAsPlayer('leftAlready', player);
    if (this.isSomeoneOut) return;
    this.isSomeoneOut = true;
    const quico = this.level.helpers.findIndex(({ kind }) => kind === 'quico');
    if (quico >= 0) this.sayAsHelper('stoppageTime', quico);
  }

  private defendPeliqueiro(player: number): void {
    const { x, z } = this.playerAt(player);
    const index = this.level.hazards.findIndex(({ kind }, hazard) => {
      if (shownAs(this.level.map, kind) !== 'peliqueiro') return false;
      const spot = this.spotOf(hazard);
      const mover = this.last?.movers.find((other) => other.hazard === hazard);
      return mover?.isActive === true && lengthOf(spot.x - x, spot.z - z) < UNTOUCHABLE;
    });
    if (index >= 0) this.sayAsHazard('noTouching', index);
  }

  private sayAsPlayer(id: BubbleId, player: number, options: SayOptions = {}): boolean {
    return this.isInSight(this.playerAt(player)) && this.bubbles.say(id, () => this.playerAt(player), { speaker: `player ${player}`, ...options });
  }

  private sayAsHelper(id: BubbleId, helper: number, options: SayOptions = {}): boolean {
    const position = this.helpers.actors[helper]?.holder.position;
    return position !== undefined && this.isInSight(position) && this.bubbles.say(id, () => position, { speaker: `helper ${helper}`, ...options });
  }

  private sayAsHazard(id: BubbleId, hazard: number, options: SayOptions = {}): boolean {
    return this.isInSight(this.spotOf(hazard)) && this.bubbles.say(id, () => this.spotOf(hazard), { speaker: `hazard ${hazard}`, ...options });
  }

  private sayAsChaser(id: BubbleId): boolean {
    const spot = (): At => this.last?.state.chaser ?? { x: 0, z: 0 };
    return this.isInSight(spot()) && this.bubbles.say(id, spot, { speaker: 'chaser' });
  }

  private isInSight({ x, z }: At): boolean {
    return this.vision.sees(x, z);
  }

  private playerAt(player: number): At {
    return this.last?.places[player] ?? { x: 0, z: 0 };
  }

  private spotOf(index: number): At {
    const { cell, track } = this.level.hazards[index];
    const mover = track.length > 0 ? this.last?.movers.find(({ hazard }) => hazard === index) : undefined;
    return mover ?? { x: centreX(this.level.size, cell), z: centreZ(this.level.size, cell) };
  }

  private roleOf(hazard: number): RoleId | undefined {
    return lookInMap(this.level.hazards[hazard], this.level.map)?.role;
  }

  dispose(): void {
    this.bubbles.dispose();
  }
}
