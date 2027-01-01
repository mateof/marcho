import { ANTIC_IDS, type AnticId, ANTICS } from '../../characters/animation/antics';
import { mixPoses, type Pose } from '../../characters/animation/pose';
import { smooth } from '../../characters/math';
import { spinLeft } from '../../sim/tricks/shells';
import { EFFECTS, FIRE, GARLIC, SLAP, WARN_TICKS } from '../../sim/tricks/tables';
import type { EffectId, Threat, Tricks } from '../../sim/tricks/types';
import type { MatchState, SimEvent } from '../../sim/types';

const FADE_SECONDS = 0.1;
const HAT_FLIES = 0.72;
const HAT_LIFT = 0.75;
const MISS_SECONDS = 0.55;
const DOWN_SECONDS = 0.12;

const EFFECT_ANTICS = {
  herbs: 'herbs',
  flame: 'stirring',
  umbrella: 'umbrella',
  inked: 'inked',
  gripped: 'gripped',
  seated: 'seated',
  slipping: 'slipping',
  slapped: 'slapped',
  drizzled: 'drizzled',
} as const satisfies Partial<Record<EffectId, AnticId>>;

const THREAT_ANTICS: Record<Threat['trick'], AnticId> = { orballo: 'sending', tinta: 'squirting', polbo: 'serving', chestnut: 'aiming', loaf: 'aiming', fire: 'puffing' };

export const comingShare = ({ trick, ticksLeft }: Pick<Threat, 'trick' | 'ticksLeft'>): number => Math.min(1, Math.max(0, 1 - ticksLeft / WARN_TICKS[trick]));

const SCALDED_ANTICS = { chestnut: 'juggling', loaf: 'eating', fire: 'puffing' } as const;

interface Showing {
  weight: number;
  seconds: number;
  share: number;
}

function isNearGarlic({ players }: MatchState, index: number): boolean {
  const { x, z } = players[index];
  return players.some((other, seat) => seat !== index && other.effects.garlic > 0 && Math.hypot(other.x - x, other.z - z) < GARLIC.keepsAway / 2);
}

export class Antics {
  isStill = false;
  scaldedBy: 'chestnut' | 'loaf' | 'fire' = 'chestnut';
  private readonly showing = new Map<AnticId, Showing>();
  private missed = Infinity;
  private landed = Infinity;

  constructor(private readonly index: number) {}

  react(event: SimEvent): void {
    if (event.type === 'trick' && event.player === this.index && (event.trick === 'chestnut' || event.trick === 'loaf' || event.trick === 'fire')) this.scaldedBy = event.trick;
    if ((event.type !== 'trick' && event.type !== 'trickMisses') || event.trick !== 'slap' || event.by !== this.index) return;
    if (event.type === 'trick') this.landed = 0;
    else this.missed = 0;
  }

  shareOf(id: AnticId): number {
    return this.showing.get(id)?.share ?? 0;
  }

  secondsOf(id: AnticId): number {
    return this.showing.get(id)?.seconds ?? 0;
  }

  update(state: MatchState, delta: number): void {
    this.missed += delta;
    this.landed += delta;
    const wanted = state.tricks && state.players[this.index].mode === 'running' ? this.wanted(state, state.tricks) : new Map<AnticId, number>();
    for (const [id, share] of wanted) {
      const shown = this.showing.get(id);
      this.showing.set(id, { weight: Math.min(1, (shown?.weight ?? 0) + delta / FADE_SECONDS), seconds: (shown?.seconds ?? 0) + delta, share });
    }
    for (const [id, shown] of this.showing) {
      if (wanted.has(id)) continue;
      shown.weight -= delta / FADE_SECONDS;
      if (shown.weight <= 0) this.showing.delete(id);
    }
  }

  private wanted(state: MatchState, { slaps, threats, bodies }: Tricks): Map<AnticId, number> {
    const { index } = this;
    const { effects } = state.players[index];
    const wanted = new Map<AnticId, number>();
    if (isNearGarlic(state, index)) wanted.set('smelling', 1);
    for (const [effect, antic] of Object.entries(EFFECT_ANTICS) as [keyof typeof EFFECT_ANTICS, AnticId][]) {
      if (effects[effect] > 0) wanted.set(antic, 1 - effects[effect] / EFFECTS[effect].ticks);
    }
    if (effects.scalded > 0) wanted.set(SCALDED_ANTICS[this.scaldedBy], 1 - effects.scalded / EFFECTS.scalded.ticks);
    for (const threat of threats) {
      if (threat.by === index) wanted.set(THREAT_ANTICS[threat.trick], comingShare(threat));
    }
    for (const body of bodies) {
      if (body.by !== index) continue;
      if (body.trick === 'fire') wanted.set('blowing', 1 - body.ticksLeft / FIRE.ticks);
      if (body.trick === 'vieira' && spinLeft(body) > 0) wanted.set('spinning', 1);
    }
    const slap = slaps.find(({ by }) => by === index);
    if (slap) wanted.set('slapping', (1 - slap.ticksLeft / SLAP.warnTicks) * 0.8);
    else if (this.landed < DOWN_SECONDS * 2) wanted.set('slapping', 0.8 + Math.min(1, this.landed / DOWN_SECONDS) * 0.2);
    else if (this.missed < MISS_SECONDS) wanted.set('missing', this.missed / MISS_SECONDS);
    return wanted;
  }

  posed(pose: Pose): Pose {
    let shown = pose;
    for (const id of ANTIC_IDS) {
      const showing = this.showing.get(id);
      if (showing) shown = mixPoses(shown, ANTICS[id](shown, { ...showing, isStill: this.isStill }), smooth(0, 1, showing.weight));
    }
    return shown;
  }

  hat(): { lift: number; turn: number } {
    const share = this.shareOf('slapped') / HAT_FLIES;
    if (share <= 0 || share >= 1) return { lift: 0, turn: 0 };
    return { lift: 4 * share * (1 - share) * HAT_LIFT, turn: this.isStill ? 0 : share * Math.PI * 2 };
  }
}
