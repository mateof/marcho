import type { PlayerClip } from '../../characters/animation/playerClips';
import type { PlayerState } from '../../sim/types';

const MOVING = 0.012;

export function clipOfPlayer(player: PlayerState, isGesturing: boolean): PlayerClip {
  const { mode, airTicks, fall, vx, vz } = player;
  if (fall) return 'jump';
  if (mode === 'stunned' || mode === 'reeled') return 'dizzy';
  if (mode === 'out' || player.danceTicks > 0) return 'cheer';
  if (player.slide) return player.slide.isTucked ? 'tuck' : 'slide';
  if (airTicks > 0) return 'jump';
  if (Math.abs(vx) + Math.abs(vz) > MOVING) return 'run';
  return isGesturing ? 'gesture' : 'idle';
}
