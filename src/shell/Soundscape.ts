import { playBell, playCount, playOwn, playRivalFinish } from '../audio/eventSounds';
import type { GameAudio } from '../audio/GameAudio';
import { call, warn } from '../audio/kindSounds';
import type { Mood } from '../audio/music';
import { MATCH } from '../sim/tuning';
import type { Level, MatchState } from '../sim/types';
import { chaserOf, hazardsAround, type HeardEvent, isHunting, kindOf } from './neighbourhood';

const HEARING_REACH = 11;
const COUNTS = 3;
const PLAYER = 0;

export class Soundscape {
  private readonly warned = new Set<number>();
  private counted = 0;
  private hasFinish = false;

  constructor(private readonly audio: GameAudio) {}

  begin(): void {
    this.warned.clear();
    this.counted = 0;
    this.hasFinish = false;
  }

  hear(event: HeardEvent, state: MatchState, level: Level): void {
    const { audio } = this;
    if (event.type === 'go') playCount(audio, true);
    else if (event.type === 'finish') {
      this.hasFinish = true;
      if (event.player === PLAYER) playOwn('finish', audio);
      else playRivalFinish(audio);
    } else if (event.type === 'moverWarns') {
      const heard = hazardsAround(level, state, state.players[PLAYER], HEARING_REACH).find(({ index }) => index === event.hazard);
      if (heard) warn(kindOf(level.hazards[event.hazard]), audio, 1 - heard.distance / HEARING_REACH, 0);
    } else if (event.type === 'chaserWakes') {
      if (event.player === PLAYER) call(chaserOf(level), audio, 1);
    } else if (event.type === 'truceStarts' || event.type === 'truceEnds' || ('player' in event && event.player === PLAYER)) playOwn(event.type, audio);
  }

  follow(state: MatchState, level: Level): void {
    this.count(state.tick);
    const player = state.players[PLAYER];
    if (state.tick >= 0 && player.mode !== 'out') {
      for (const { index, kind, distance, across, stage } of hazardsAround(level, state, player, HEARING_REACH)) {
        if (stage !== 'warning') this.warned.delete(index);
        else if (!this.warned.has(index)) {
          this.warned.add(index);
          warn(kind, this.audio, (1 - distance / HEARING_REACH) ** 1.5, Math.max(-0.8, Math.min(0.8, across / HEARING_REACH)));
        }
      }
    }
    this.audio.setMood(this.moodOf(state));
    this.audio.update();
  }

  ring(): void {
    playBell(this.audio);
  }

  private moodOf(state: MatchState): Mood {
    const { chaser, tick } = state;
    if (tick < -MATCH.countdownTicks) return 'menu';
    if (tick < 0) return 'silent';
    if (state.players[PLAYER].mode === 'out') return 'menu';
    if (isHunting(chaser, PLAYER)) return 'chase';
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
