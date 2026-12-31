import { isOpen, neighbour } from './maze/grid';
import { cellAt } from './space';
import { ADVICE } from './tuning';
import type { Level, MatchState } from './types';

function adviceInReach(level: Level, cell: number): number {
  return level.advice.findIndex(({ helper, from }) => {
    let reached = level.helpers[helper].cell;
    for (let step = 0; step < ADVICE.cells; step++) {
      if (!isOpen(level, reached, from)) return false;
      reached = neighbour(level.size, reached, from);
      if (reached === cell) return true;
    }
    return false;
  });
}

export function hearAdvice(level: Level, state: MatchState, index: number): void {
  const player = state.players[index];
  if (player.mode !== 'running') return;
  const advice = adviceInReach(level, cellAt(level.size, player.x, player.z));
  if (advice < 0) {
    if (!level.helpers.some(({ cell }) => cell === cellAt(level.size, player.x, player.z))) player.adviceHeard = null;
    return;
  }
  if (player.adviceHeard !== null) return;
  player.adviceHeard = advice;
  state.events.push({ type: 'advice', player: index, advice });
}
