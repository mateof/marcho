import type { MatchState, PlayerState } from '../types';
import { type Effect, EFFECTS } from './tables';
import { EFFECT_IDS, type EffectId, type Effects } from './types';

export function noEffects(): Effects {
  return Object.fromEntries(EFFECT_IDS.map((id) => [id, 0])) as Effects;
}

function isUnder({ effects }: Pick<PlayerState, 'effects'>, isSuch: (effect: Effect) => boolean): boolean {
  for (const id of EFFECT_IDS) if (effects[id] > 0 && isSuch(EFFECTS[id])) return true;
  return false;
}

export function isHelpless(player: Pick<PlayerState, 'effects'>): boolean {
  return isUnder(player, (effect) => effect.isHelpless);
}

export function isHarmed(player: Pick<PlayerState, 'effects' | 'stainTicks'>): boolean {
  return player.stainTicks > 0 || isUnder(player, ({ turn }) => turn === 'harm');
}

export function boostOf({ effects }: Pick<PlayerState, 'effects'>): number {
  let boost = 1;
  for (const id of EFFECT_IDS) if (effects[id] > 0) boost = Math.max(boost, EFFECTS[id].pace);
  return boost;
}

export function burdenOf({ effects }: Pick<PlayerState, 'effects'>): number {
  let burden = 1;
  for (const id of EFFECT_IDS) if (effects[id] > 0) burden = Math.min(burden, EFFECTS[id].pace);
  return burden;
}

export function gripOf({ effects }: Pick<PlayerState, 'effects'>): number {
  let grip = 1;
  for (const id of EFFECT_IDS) if (effects[id] > 0) grip = Math.min(grip, EFFECTS[id].grip);
  return grip;
}

export function grant(player: PlayerState, id: EffectId): void {
  const { ticks, turn } = EFFECTS[id];
  if (turn !== null) {
    for (const other of EFFECT_IDS) if (EFFECTS[other].turn === turn) player.effects[other] = 0;
  }
  player.effects[id] = ticks;
}

export function endEffect(state: MatchState, index: number, effect: EffectId): void {
  state.players[index].effects[effect] = 0;
  state.events.push({ type: 'effectEnds', player: index, effect });
}

export function wearOff(state: MatchState): void {
  state.players.forEach((player, index) => {
    if (player.guardTicks > 0) player.guardTicks -= 1;
    for (const effect of EFFECT_IDS) {
      if (player.effects[effect] === 0) continue;
      if (player.effects[effect] === 1) endEffect(state, index, effect);
      else player.effects[effect] -= 1;
    }
  });
}
