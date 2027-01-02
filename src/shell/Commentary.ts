import { bubbleText } from '../i18n/bubbles';
import { fill } from '../i18n/format';
import type { Language } from '../i18n/languages';
import { MESSAGES, type Messages } from '../i18n/messages';
import type { ItemId, TrickId } from '../sim/tricks/types';
import { ITEM_HELP } from '../ui/FairList';
import { neighbourText } from '../i18n/neighbours';
import { shoutFor, shownAs } from '../render/maps';
import { lengthOf } from '../sim/math';
import { sideOfSlide, SLIDES } from '../sim/slides';
import { GULLS, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, SimEvent } from '../sim/types';
import { type GroundAhead, isHunting, kindOf } from './neighbourhood';

export type Tone = 'plain' | 'good' | 'alert';

export interface Notice {
  text: string;
  detail?: string;
  tone: Tone;
  isInBubble?: boolean;
  yieldsToAlerts?: boolean;
  settles?: string;
}

const TRICK_NAMES: Record<TrickId, keyof Messages> = {
  slap: 'slap',
  chestnut: 'chestnut',
  loaf: 'loaf',
  fire: 'pementoHot',
  platano: 'platano',
  orballo: 'orballo',
  vieira: 'vieira',
  tinta: 'tinta',
  polbo: 'polbo',
};
const USED: Partial<Record<ItemId, keyof Messages>> = { queimada: 'queimadaOn', allo: 'alloOn', herbas: 'herbasOn' };
const WARNED: Partial<Record<TrickId, keyof Messages>> = { vieira: 'vieiraWarns', tinta: 'tintaWarns', polbo: 'polboWarns', orballo: 'orballo', chestnut: 'chestnutWarns', loaf: 'loafWarns' };
const LANDED: Partial<Record<TrickId, keyof Messages>> = { chestnut: 'scalded', loaf: 'scalded', fire: 'scalded', platano: 'platanoHit', polbo: 'polboHit' };
const TOLD_TO_THE_THROWER: readonly TrickId[] = ['vieira', 'tinta', 'polbo', 'chestnut', 'loaf'];
const BEATEN: Partial<Record<string, keyof Messages>> = { evaristo: 'evaristoBeaten', guerreiro: 'warriorBeaten', sebesaurio: 'sebesaurioBeaten', tuna: 'tunaBeaten' };
const SEATED: Partial<Record<string, keyof Messages>> = { tuna: 'tunaSits' };
const RELEASED: Partial<Record<string, keyof Messages>> = { tuna: 'tunaLetsGo' };
const FIRE_SEEN = 6;
const GROUND_HINTS: Record<GroundAhead, keyof Messages> = { drop: 'dropAhead', uphill: 'uphillAhead', leap: 'streamAhead' };
const ARROWS = ['→', '↓', '←', '↑'];

const secondsLeft = ({ endsAt, tick }: MatchState): number => Math.ceil((endsAt - tick) / TICK_RATE);

export class Commentary {
  private own = 0;
  private isChased = false;
  private someoneIsOut = false;

  constructor(
    public language: Language,
    private readonly nameOf: (seat: number) => string,
  ) {}

  begin(own = 0): void {
    this.own = own;
    this.isChased = false;
    this.someoneIsOut = false;
  }

  hint(kind: string): Notice | null {
    const text = neighbourText(kind, this.language);
    return text && { text: text.hint, detail: text.name, tone: 'plain' };
  }

  itemHelp(id: ItemId | 'slap'): Notice {
    return { text: this.messages[id], detail: this.messages[ITEM_HELP[id]], tone: 'plain' };
  }

  handsFull(): Notice {
    return { text: this.messages.handsFull, detail: this.messages.basketHow, tone: 'plain' };
  }

  groundHint(ground: GroundAhead): Notice {
    return { text: this.messages[GROUND_HINTS[ground]], tone: 'plain' };
  }

  gullWarning(): Notice {
    return { text: this.messages.gullWarning, detail: this.messages.lambona, tone: 'alert' };
  }

  slideHelp(slide: number, level: Level): Notice {
    const { messages } = this;
    const side = sideOfSlide(level.size, level.slides[slide]);
    const { kind } = level.slides[slide];
    const ways = [(side + 1) % 4, (side + 3) % 4].sort((one, other) => other - one).map((way) => ARROWS[way]);
    const lanes = `${ways.join(' ')} ${messages.slideHelp}`;
    return {
      text: `${kind === 'park' ? messages.parkSlide : messages.waterSlide} ${ARROWS[side]}`,
      detail: SLIDES[kind].canBrake ? `${lanes} ${messages.slideBrake}` : lanes,
      tone: 'plain',
    };
  }

  rivalNear({ hazards }: Level): Notice {
    const isCheloAround = hazards.some(({ kind }) => kind === 'chelo');
    if (!isCheloAround) return { text: this.messages.rivalNear, tone: 'plain' };
    return { text: bubbleText('nearlyOut', {}, this.language), detail: neighbourText('chelo', this.language)?.name, tone: 'plain' };
  }

  read(event: SimEvent, state: MatchState, level: Level): Notice | null {
    if ('player' in event && event.player !== this.own) return this.readRival(event, state);
    const { messages } = this;
    const hit = (hazard: number): string | undefined => neighbourText(shownAs(level.map, kindOf(level.hazards[hazard])), this.language)?.hit;
    const chaser = neighbourText(shownAs(level.map, level.chaser), this.language);
    switch (event.type) {
      case 'stun':
        return { text: hit(event.hazard) ?? messages.gotStunned, tone: 'alert' };
      case 'caught':
      case 'shove':
        return { text: hit(event.hazard) ?? messages.gotStunned, tone: 'alert', isInBubble: event.type === 'caught' && level.hazards[event.hazard]?.kind === 'herminia' };
      case 'reel': {
        this.isChased = false;
        const back = event.to === 'knot' ? messages.toKnot : messages.toCentre;
        const blow = event.hazard === null ? chaser?.hit : hit(event.hazard);
        return blow ? { text: blow, detail: back, tone: 'alert' } : { text: back, tone: 'alert' };
      }
      case 'chaserWakes':
        this.isChased = true;
        return { text: chaser?.hint ?? messages.chaserBehind, detail: chaser?.name, tone: 'alert' };
      case 'chaserGivesUp': {
        const wasChased = this.isChased;
        this.isChased = false;
        return wasChased ? { text: messages.escaped, tone: 'good' } : null;
      }
      case 'chaserDefeated':
        this.isChased = false;
        return { text: messages[BEATEN[shownAs(level.map, level.chaser)] ?? 'chaserBeaten'], tone: 'good' };
      case 'bite':
        return { text: chaser?.hit ?? messages.chaserBehind, tone: 'alert' };
      case 'shout':
        return { text: bubbleText(shoutFor(level.map, level.chaser), {}, this.language), tone: 'good', isInBubble: true };
      case 'letGo':
        this.isChased = false;
        return { text: messages[RELEASED[shownAs(level.map, level.chaser)] ?? 'dogLetsGo'], tone: 'good' };
      case 'dogSits':
        this.isChased = false;
        return { text: messages[SEATED[shownAs(level.map, level.chaser)] ?? 'dogSits'], tone: 'good' };
      case 'pickup':
        return { text: messages.gotChestnut, tone: 'good' };
      case 'loaf':
        return { text: messages.gotLoaf, tone: 'good' };
      case 'greet':
        return { text: bubbleText('offYouGo', {}, this.language), tone: 'good', isInBubble: true };
      case 'truceStarts':
        return { text: messages.truce, tone: 'good' };
      case 'advice': {
        const advice = level.advice[event.advice];
        if (!advice) return null;
        const quico = neighbourText('quico', this.language)?.name ?? '';
        return {
          text: bubbleText(advice.isSure ? 'adviceSure' : 'adviceDoubt', {}, this.language),
          detail: `${quico} ${ARROWS[advice.points]}`,
          tone: 'plain',
          isInBubble: true,
        };
      }
      case 'basket':
        return { text: messages[event.item], tone: 'good' };
      case 'itemUsed':
        return USED[event.item] ? { text: messages[USED[event.item]!], tone: 'good' } : null;
      case 'pepperBurns':
        return { text: messages.pementoHot, tone: 'good' };
      case 'umbrellaFlips':
        return { text: messages.paraugasFlips, tone: 'good' };
      case 'flameGuards': {
        const warning = WARNED[event.trick];
        return { text: messages.queimadaGuards, detail: messages[TRICK_NAMES[event.trick]], tone: 'good', yieldsToAlerts: true, settles: warning && messages[warning] };
      }
      case 'cloudPasses':
        return { text: messages.orballoHit, detail: messages.orballoPass, tone: 'alert' };
      case 'trickWarns':
        return WARNED[event.trick] ? { text: messages[WARNED[event.trick]!], detail: event.by === this.own ? undefined : this.nameOf(event.by), tone: 'alert' } : null;
      case 'trick':
        return this.readTrick(event);
      case 'trickMisses':
        return event.why === 'spared' ? null : { text: messages.gullMissed, tone: 'good', yieldsToAlerts: true };
      case 'splash':
        return { text: messages.streamAhead, tone: 'alert' };
      case 'splat':
        return { text: messages.gullHit, detail: messages.lambona, tone: 'alert' };
      case 'gullMisses':
        return this.isCloseShave(state) ? { text: messages.gullMissed, detail: messages.lambona, tone: 'good', yieldsToAlerts: true } : null;
      case 'turbo':
        return { text: messages.turbo, tone: 'good', yieldsToAlerts: true };
      case 'slideEnds':
        return event.isClean ? { text: messages.cleanSlide, tone: 'good', yieldsToAlerts: true } : null;
      case 'lookout':
        return { text: messages.lookout, tone: 'good' };
      case 'finish':
        return this.readOwnExit(state);
      default:
        return null;
    }
  }

  private readTrick({ trick, by }: Extract<SimEvent, { type: 'trick' }>): Notice {
    const { messages } = this;
    if (trick === 'slap') return { text: messages.gotSlapped, detail: this.nameOf(by), tone: 'alert' };
    const name = messages[TRICK_NAMES[trick]];
    if (trick === 'orballo') return { text: messages.orballoHit, detail: messages.orballoPass, tone: 'alert' };
    const blame = by === this.own ? name : fill(messages.hitBy, { name: this.nameOf(by), trick: name });
    return LANDED[trick] ? { text: messages[LANDED[trick]!], detail: blame, tone: 'alert' } : { text: blame, tone: 'alert' };
  }

  private isCloseShave({ players, gulls, chaser }: MatchState): boolean {
    const [player, gull] = [players[this.own], gulls[this.own]];
    if (player.mode !== 'running' || isHunting(chaser, this.own)) return false;
    return lengthOf(player.x - gull.x, player.z - gull.z) < GULLS.radius * 2;
  }

  private readRival(event: Extract<SimEvent, { player: number }>, state: MatchState): Notice | null {
    if (event.type === 'truceStarts') return { text: this.messages.truce, tone: 'good' };
    if (event.type === 'cloudPasses' && event.from === this.own) return { text: this.messages.gullMissed, detail: this.messages.orballo, tone: 'good', yieldsToAlerts: true };
    if (event.type === 'trick' && event.by === this.own && TOLD_TO_THE_THROWER.includes(event.trick)) {
      const name = this.messages[TRICK_NAMES[event.trick]];
      return { text: this.messages.youHit, detail: event.trick === 'tinta' ? name : `${this.nameOf(event.player)} · ${name}`, tone: 'good', yieldsToAlerts: true };
    }
    if (event.type === 'pepperBurns') {
      const [me, rival] = [state.players[this.own], state.players[event.player]];
      const isNear = me.mode === 'running' && lengthOf(me.x - rival.x, me.z - rival.z) < FIRE_SEEN;
      return isNear ? { text: this.messages.pementoHot, detail: this.nameOf(event.player), tone: 'alert' } : null;
    }
    if (event.type !== 'finish') return null;
    const isFirst = !this.someoneIsOut;
    this.someoneIsOut = true;
    if (!isFirst || state.players[this.own].mode === 'out') return null;
    return { text: fill(this.messages.rivalOut, { name: this.nameOf(event.player), seconds: secondsLeft(state) }), tone: 'alert' };
  }

  private readOwnExit(state: MatchState): Notice | null {
    const isFirst = !this.someoneIsOut;
    this.someoneIsOut = true;
    if (!isFirst || state.players.every(({ mode }) => mode === 'out')) return null;
    return { text: this.messages.youOut, detail: fill(this.messages.othersHave, { seconds: secondsLeft(state) }), tone: 'good', isInBubble: true };
  }

  private get messages(): Messages {
    return MESSAGES[this.language];
  }
}
