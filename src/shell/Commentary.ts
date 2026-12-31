import { bubbleText } from '../i18n/bubbles';
import { fill } from '../i18n/format';
import type { Language } from '../i18n/languages';
import { MESSAGES, type Messages } from '../i18n/messages';
import { neighbourText } from '../i18n/neighbours';
import { MATCH, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState } from '../sim/types';
import { adviceAt, chaserOf, type HeardEvent, kindOf } from './neighbourhood';

export type Tone = 'plain' | 'good' | 'alert';

export interface Notice {
  text: string;
  detail?: string;
  tone: Tone;
  isAdvice?: boolean;
}

const PLAYER = 0;
const ARROWS = ['→', '↓', '←', '↑'];

export class Commentary {
  private isChased = false;
  private someoneIsOut = false;
  private shoutedAt = -Infinity;

  constructor(
    public language: Language,
    private readonly nameOf: (seat: number) => string,
  ) {}

  begin(): void {
    this.isChased = false;
    this.someoneIsOut = false;
    this.shoutedAt = -Infinity;
  }

  hint(kind: string): Notice | null {
    const text = neighbourText(kind, this.language);
    return text && { text: text.hint, detail: text.name, tone: 'plain' };
  }

  read(event: HeardEvent, state: MatchState, level: Level): Notice | null {
    if ('player' in event && event.player !== PLAYER) return this.readRival(event, state);
    const { messages } = this;
    const hit = (hazard: number): string | undefined => neighbourText(kindOf(level.hazards[hazard]), this.language)?.hit;
    const chaser = neighbourText(chaserOf(level), this.language);
    switch (event.type) {
      case 'stun':
        return { text: hit(event.hazard) ?? messages.gotStunned, tone: 'alert' };
      case 'caught':
      case 'shove':
        return { text: hit(event.hazard) ?? messages.gotStunned, tone: 'alert' };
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
        return { text: messages.chaserBeaten, tone: 'good' };
      case 'bite':
        return { text: chaser?.hit ?? messages.chaserBehind, tone: 'alert' };
      case 'shout':
        this.shoutedAt = state.tick;
        return { text: this.passDog, tone: 'good' };
      case 'letGo':
        this.isChased = false;
        return this.shoutedAt === state.tick ? { text: this.passDog, detail: messages.dogLetsGo, tone: 'good' } : { text: messages.dogLetsGo, tone: 'good' };
      case 'dogSits':
        this.isChased = false;
        return { text: this.passDog, detail: messages.dogSits, tone: 'good' };
      case 'pickup':
        return { text: messages.gotChestnut, tone: 'good' };
      case 'loaf':
        return { text: messages.gotLoaf, tone: 'good' };
      case 'greet':
        return { text: messages.greeted, tone: 'good' };
      case 'truceStarts':
        return { text: messages.truce, tone: 'good' };
      case 'advice': {
        const advice = adviceAt(level, event.advice);
        if (!advice) return null;
        const quico = neighbourText('quico', this.language)?.name ?? '';
        return {
          text: bubbleText(advice.isSure ? 'adviceSure' : 'adviceDoubt', {}, this.language),
          detail: `${quico} ${ARROWS[advice.points]}`,
          tone: 'plain',
          isAdvice: true,
        };
      }
      case 'lookout':
        return { text: messages.lookout, tone: 'good' };
      case 'finish':
        this.someoneIsOut = true;
        return null;
      default:
        return null;
    }
  }

  private readRival(event: Extract<HeardEvent, { player: number }>, state: MatchState): Notice | null {
    if (event.type === 'truceStarts') return { text: this.messages.truce, tone: 'good' };
    if (event.type !== 'finish') return null;
    const isFirst = !this.someoneIsOut;
    this.someoneIsOut = true;
    if (!isFirst || state.players[PLAYER].mode === 'out') return null;
    const seconds = Math.ceil(Math.min(MATCH.courtesyTicks, state.endsAt - state.tick) / TICK_RATE);
    return { text: fill(this.messages.rivalOut, { name: this.nameOf(event.player), seconds }), tone: 'alert' };
  }

  private get passDog(): string {
    return bubbleText('passDog', {}, this.language);
  }

  private get messages(): Messages {
    return MESSAGES[this.language];
  }
}
