import { Group, type Material } from 'three';
import type { Level, SimEvent } from '../../sim/types';
import type { Particles } from '../effects/Particles';
import type { Vision } from '../core/Vision';
import type { Snapshot } from '../WorldView';
import type { GroundAt } from './ground';
import { Turbos } from './Turbos';

export class RideStage {
  readonly group = new Group();
  isStill = false;
  private readonly turbos: Turbos;

  constructor(level: Level, players: number, material: Material, vision: Vision, particles: Particles, groundAt: GroundAt) {
    this.turbos = new Turbos(level, players, material, vision, particles, groundAt);
    this.group.add(this.turbos.mesh);
  }

  react(_event: SimEvent, _snapshot: Snapshot): void {}

  update({ state, places }: Snapshot, seconds: number, delta: number, isOverview: boolean): void {
    this.group.visible = !isOverview;
    this.turbos.isStill = this.isStill;
    this.turbos.update(state, places, seconds, delta);
  }

  dispose(): void {
    this.turbos.dispose();
    this.group.clear();
  }
}
