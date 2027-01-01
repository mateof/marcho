import type { Level, MatchState } from '../types';
import { closeTheArm } from './arms';
import { burstCloud, burstInk } from './clouds';
import { breatheFire } from './peppers';
import { hasFreeHand } from './slaps';
import { dropInTheRing } from './throws';
import type { Blow, Threat, Tricks } from './types';

const NEEDS_THE_HAND: readonly Threat['trick'][] = ['fire', 'polbo'];

function land(level: Level, state: MatchState, tricks: Tricks, threat: Threat): Blow[] {
  switch (threat.trick) {
    case 'chestnut':
    case 'loaf':
      return dropInTheRing(state, threat);
    case 'fire':
      return breatheFire(state, tricks, threat.by);
    case 'orballo':
      return burstCloud(state, tricks, threat);
    case 'tinta':
      return burstInk(state, tricks, threat);
    case 'polbo':
      return closeTheArm(level, state, threat, tricks);
  }
}

export function comeTrue(level: Level, state: MatchState, tricks: Tricks): Blow[] {
  const { players } = state;
  tricks.threats = tricks.threats.filter(({ trick, by, victim }) => players[victim].mode !== 'out' && (!NEEDS_THE_HAND.includes(trick) || hasFreeHand(players[by])));
  for (const threat of tricks.threats) {
    threat.ticksLeft -= 1;
    threat.isDodged ||= players[threat.victim].airTicks > 0;
  }
  const due = tricks.threats.filter(({ ticksLeft }) => ticksLeft <= 0);
  tricks.threats = tricks.threats.filter(({ ticksLeft }) => ticksLeft > 0);
  return due.flatMap((threat) => land(level, state, tricks, threat));
}
