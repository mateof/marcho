import { STEP_X, STEP_Z } from '../sim/maze/grid';
import { centreX, centreZ } from '../sim/space';
import { MAZE, TICK_RATE } from '../sim/tuning';
import type { Level, MatchState, PlayerState } from '../sim/types';
import { element, icon, ICONS } from './dom';

export const BEACONS_AT = 150 * TICK_RATE;
const EXITS = 4;
const PLAYER = 0;

export class EdgeMarks {
  readonly root = element('div', { class: 'edge-marks', 'aria-hidden': 'true' });
  private readonly chaser = element('span', { class: 'edge-mark edge-chaser' }, icon(ICONS.alert));
  private readonly beacons = Array.from({ length: EXITS }, () => element('span', { class: 'edge-mark edge-beacon' }, icon(ICONS.flag)));

  constructor() {
    this.root.append(this.chaser, ...this.beacons);
  }

  update(level: Level, state: MatchState): void {
    const player = state.players[PLAYER];
    const isLoose = player.mode !== 'out';
    const { chaser } = state;
    const isHunted = isLoose && chaser.target === PLAYER && (chaser.mode === 'warning' || chaser.mode === 'chasing');
    this.point(this.chaser, isHunted, player, chaser.x, chaser.z);
    this.beacons.forEach((beacon, index) => {
      const exit = level.exits[index];
      if (!exit) return;
      const x = centreX(level.size, exit.cell) + STEP_X[exit.side] * MAZE.cell;
      const z = centreZ(level.size, exit.cell) + STEP_Z[exit.side] * MAZE.cell;
      this.point(beacon, isLoose && state.tick >= BEACONS_AT, player, x, z);
    });
  }

  private point(mark: HTMLElement, visible: boolean, player: PlayerState, x: number, z: number): void {
    mark.hidden = !visible;
    if (!visible) return;
    const angle = Math.atan2(z - player.z, x - player.x);
    mark.style.setProperty('--across', Math.cos(angle).toFixed(3));
    mark.style.setProperty('--down', Math.sin(angle).toFixed(3));
  }
}
