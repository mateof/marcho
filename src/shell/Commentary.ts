import { bubbleText } from '../i18n/bubbles';
import { fill } from '../i18n/format';
import type { Language } from '../i18n/languages';
import { MESSAGES, type Messages } from '../i18n/messages';
import { neighbourText } from '../i18n/neighbours';
import { shownAs } from '../render/maps';
import { lengthOf } from '../sim/math';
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
}

const PLAYER = 0;
const GROUND_HINTS: Record<GroundAhead, keyof Messages> = { drop: 'dropAhead', uphill: 'uphillAhead', leap: 'streamAhead' };
const ARROWS = ['→', '↓', '←', '↑'];

const secondsLeft = ({ endsAt, tick }: MatchState): number => Math.ceil((endsAt - tick) / TICK_RATE);

export class Commentary {
  private isChased = false;
  private someoneIsOut = false;

  constructor(
    public language: Language,
    private readonly nameOf: (seat: number) => string,
  ) {}

  begin(): void {
    this.isChased = false;
    this.someoneIsOut = false;
  }

  hint(kind: string): Notice | null {
    const text = neighbourText(kind, this.language);
    return text && { text: text.hint, detail: text.name, tone: 'plain' };
  }

  groundHint(ground: GroundAhead): Notice {
    return { text: this.messages[GROUND_HINTS[ground]], tone: 'plain' };
  }

  gullWarning(): Notice {
    return { text: this.messages.gullWarning, detail: this.messages.lambona, tone: 'alert' };
  }

  rivalNear({ hazards }: Level): Notice {
    const isCheloAround = hazards.some(({ kind }) => kind === 'chelo');
    if (!isCheloAround) return { text: this.messages.rivalNear, tone: 'plain' };
    return { text: bubbleText('nearlyOut', {}, this.language), detail: neighbourText('chelo', this.language)?.name, tone: 'plain' };
  }

  read(event: SimEvent, state: MatchState, level: Level): Notice | null {
    if ('player' in event && event.player !== PLAYER) return this.readRival(event, state);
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
        return { text: shownAs(level.map, level.chaser) === 'evaristo' ? messages.evaristoBeaten : messages.chaserBeaten, tone: 'good' };
      case 'bite':
        return { text: chaser?.hit ?? messages.chaserBehind, tone: 'alert' };
      case 'shout':
        return { text: this.passDog, tone: 'good', isInBubble: true };
      case 'letGo':
        this.isChased = false;
        return { text: messages.dogLetsGo, tone: 'good' };
      case 'dogSits':
        this.isChased = false;
        return { text: messages.dogSits, tone: 'good' };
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
      case 'splash':
        return { text: messages.streamAhead, tone: 'alert' };
      case 'splat':
        return { text: messages.gullHit, detail: messages.lambona, tone: 'alert' };
      case 'gullMisses':
        return this.isCloseShave(state) ? { text: messages.gullMissed, detail: messages.lambona, tone: 'good', yieldsToAlerts: true } : null;
      case 'lookout':
        return { text: messages.lookout, tone: 'good' };
      case 'finish':
        return this.readOwnExit(state);
      default:
        return null;
    }
  }

  private isCloseShave({ players: [player], gulls: [gull], chaser }: MatchState): boolean {
    if (player.mode !== 'running' || isHunting(chaser, PLAYER)) return false;
    return lengthOf(player.x - gull.x, player.z - gull.z) < GULLS.radius * 2;
  }

  private readRival(event: Extract<SimEvent, { player: number }>, state: MatchState): Notice | null {
    if (event.type === 'truceStarts') return { text: this.messages.truce, tone: 'good' };
    if (event.type !== 'finish') return null;
    const isFirst = !this.someoneIsOut;
    this.someoneIsOut = true;
    if (!isFirst || state.players[PLAYER].mode === 'out') return null;
    return { text: fill(this.messages.rivalOut, { name: this.nameOf(event.player), seconds: secondsLeft(state) }), tone: 'alert' };
  }

  private readOwnExit(state: MatchState): Notice | null {
    const isFirst = !this.someoneIsOut;
    this.someoneIsOut = true;
    if (!isFirst || state.players.every(({ mode }) => mode === 'out')) return null;
    return { text: this.messages.youOut, detail: fill(this.messages.othersHave, { seconds: secondsLeft(state) }), tone: 'good', isInBubble: true };
  }

  private get passDog(): string {
    return bubbleText('passDog', {}, this.language);
  }

  private get messages(): Messages {
    return MESSAGES[this.language];
  }
}
