import type { PlayerClip } from '../../characters/animation/playerClips';
import type { PlayerState } from '../../sim/types';
import { playerExtras } from '../neighbours';

const MOVING = 0.012;

export function clipOfPlayer(player: PlayerState, isGesturing: boolean): PlayerClip {
  const { mode, airTicks, vx, vz } = player;
  if (mode === 'stunned' || mode === 'reeled') return 'dizzy';
  if (mode === 'out' || (playerExtras(player).danceTicks ?? 0) > 0) return 'cheer';
  if (airTicks > 0) return 'jump';
  if (Math.abs(vx) + Math.abs(vz) > MOVING) return 'run';
  return isGesturing ? 'gesture' : 'idle';
}
