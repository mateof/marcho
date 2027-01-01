import { boostOf, burdenOf } from '../tricks/effects';
import { EFFECTS } from '../tricks/tables';
import { EFFECT_IDS } from '../tricks/types';
import type { PlayerState } from '../types';

export interface Pace {
  share: number;
  lasts: number;
}

export function paceOfRival(self: Pick<PlayerState, 'effects'>): Pace {
  const lasting = EFFECT_IDS.filter((id) => self.effects[id] > 0 && EFFECTS[id].pace !== 1).map((id) => self.effects[id]);
  return { share: boostOf(self) * burdenOf(self), lasts: lasting.length === 0 ? 0 : Math.min(...lasting) };
}

export function brakingShare({ share }: Pace): number {
  return Math.max(1, share * share);
}
