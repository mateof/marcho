import { Group } from 'three';
import type { SimEvent } from '../../sim/types';
import type { Snapshot } from '../WorldView';
import type { GroundAt } from './ground';

export class RideStage {
  readonly group = new Group();
  isStill = false;

  constructor(protected readonly groundAt: GroundAt) {}

  react(_event: SimEvent, _snapshot: Snapshot): void {}

  update(_snapshot: Snapshot, _seconds: number, _delta: number): void {}

  dispose(): void {
    this.group.clear();
  }
}
