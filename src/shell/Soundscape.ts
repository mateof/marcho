import { JIG_STEPS_A_SECOND, playBell, playCount, playGullLaugh, playGullWhistle, playOwn, playPipes, playRivalFinish } from '../audio/eventSounds';
import type { GameAudio } from '../audio/GameAudio';
import { call, warn } from '../audio/kindSounds';
import type { Mood } from '../audio/music';
import { playTrick } from '../audio/trickSounds';
import { MOVER_HEARD } from '../render/hazards/clock';
import { gullSide } from '../render/lambona/flight';
import { shownAs } from '../render/maps';
import { landsAfter } from '../sim/gulls';
import { MATCH, PIPER, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, SimEvent } from '../sim/types';
import { hazardsAround, isHunting, type NearbyHazard } from './neighbourhood';

const HEARING_REACH = 11;
const CALL_TICKS = 40;
const FAINTEST_CALL = 0.15;
const CHELO_SHOUTS = 0.5;
const COUNTS = 3;
const GULL_SIDE = 0.7;
const sideOf = (across: number, reach: number): number => Math.max(-0.8, Math.min(0.8, across / reach));

export class Soundscape {
  private readonly warned = new Set<number>();
  private readonly called = new Map<number, { tick: number; distance: number }>();
  private own = 0;
  private piped = '';
  private counted = 0;
  private hasFinish = false;
  private isGullComing = false;
  private whistle: AbortController | null = null;

  constructor(private readonly audio: GameAudio) {}

  begin(own = 0): void {
    this.own = own;
    this.warned.clear();
    this.called.clear();
    this.piped = '';
    this.counted = 0;
    this.hasFinish = false;
    this.isGullComing = false;
    this.stopWhistle();
  }

  stopWhistle(): void {
    this.whistle?.abort();
    this.whistle = null;
  }

  hear(event: SimEvent, level: Level): void {
    const { audio } = this;
    if (event.type === 'go') playCount(audio, true);
    else if (event.type === 'finish') {
      this.hasFinish = true;
      if (event.player === this.own) playOwn('finish', audio);
      else playRivalFinish(audio);
    } else if (event.type === 'chaserWakes') {
      if (event.player === this.own) call(shownAs(level.map, level.chaser), audio, 1);
    } else if (event.type === 'gullFixes') {
      if (event.player === this.own) this.whistleDown(level);
    } else if (event.type === 'gullLeaves') {
      if (event.player === this.own) this.stopWhistle();
    } else if ('by' in event && event.by === this.own) playTrick(event, audio);
    else if (event.type === 'truceEnds' || ('player' in event && event.player === this.own)) {
      playOwn(event.type, audio);
      playTrick(event, audio);
    }
  }

  follow(state: MatchState, level: Level): void {
    this.count(state.tick);
    const player = state.players[this.own];
    if (state.tick >= 0 && player.mode !== 'out') {
      for (const hazard of hazardsAround(level, state, player, MOVER_HEARD)) {
        if (hazard.isTraveller) this.announce(hazard, state.tick);
        else if (hazard.distance < HEARING_REACH) this.warnOf(hazard);
      }
    }
    this.laugh(state);
    this.pipe(state);
    this.audio.setMood(this.moodOf(state));
    this.audio.update();
  }

  private warnOf({ index, kind, distance, across, stage }: NearbyHazard): void {
    if (stage !== 'warning') this.warned.delete(index);
    else if (!this.warned.has(index)) {
      this.warned.add(index);
      warn(kind, this.audio, (1 - distance / HEARING_REACH) ** 1.5, sideOf(across, HEARING_REACH));
    }
  }

  private announce({ index, kind, distance, across, isAbout }: NearbyHazard, tick: number): void {
    if (!isAbout) {
      this.called.delete(index);
      return;
    }
    const known = this.called.get(index);
    const last = known && tick - known.tick < CALL_TICKS * 2 ? known : undefined;
    if (last && tick - last.tick < CALL_TICKS) return;
    this.called.set(index, { tick, distance });
    if (last && distance >= last.distance) return;
    warn(kind, this.audio, FAINTEST_CALL + (1 - FAINTEST_CALL) * (1 - distance / MOVER_HEARD) ** 1.5, sideOf(across, MOVER_HEARD));
  }

  private laugh({ gulls, sky }: MatchState): void {
    const gull = gulls[this.own];
    const isComing = gull.phase === 'following';
    if (isComing && !this.isGullComing) playGullLaugh(this.audio, gullSide(sky, gull.target) * GULL_SIDE);
    this.isGullComing = isComing;
  }

  private whistleDown(level: Level): void {
    this.stopWhistle();
    this.whistle = new AbortController();
    playGullWhistle(this.audio, landsAfter(level) / TICK_RATE, this.whistle.signal);
  }

  private pipe({ truces, tick }: MatchState): void {
    const truce = truces.findLast(({ helper }) => helper !== null);
    if (!truce) return;
    const step = Math.floor(((tick - truce.endsAt + PIPER.truceTicks) * JIG_STEPS_A_SECOND) / TICK_RATE);
    const note = `${truce.endsAt} ${step}`;
    if (note === this.piped) return;
    this.piped = note;
    playPipes(this.audio, step);
  }

  ring({ hazards }: Level): void {
    if (hazards.some(({ kind }) => kind === 'chelo')) warn('chelo', this.audio, CHELO_SHOUTS, 0);
    else playBell(this.audio);
  }

  private moodOf(state: MatchState): Mood {
    const { chaser, tick } = state;
    if (tick < -MATCH.countdownTicks) return 'menu';
    if (tick < 0) return 'silent';
    if (state.players[this.own].mode === 'out') return 'menu';
    if (isHunting(chaser, this.own)) return 'chase';
    return this.hasFinish ? 'final' : 'race';
  }

  private count(tick: number): void {
    if (tick < -MATCH.countdownTicks || tick >= 0) return;
    const number = Math.ceil((-tick / MATCH.countdownTicks) * COUNTS);
    if (number === this.counted) return;
    this.counted = number;
    playCount(this.audio, false);
  }
}
