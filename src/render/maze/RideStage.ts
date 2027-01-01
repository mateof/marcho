import { Group, type Material } from 'three';
import type { Level, SimEvent } from '../../sim/types';
import type { Particles } from '../effects/Particles';
import type { Vision } from '../core/Vision';
import type { Snapshot } from '../WorldView';
import { type GroundAt, type LieAt, lieOf } from './ground';
import { Slides } from './Slides';
import { Turbos } from './Turbos';

export class RideStage {
  readonly group = new Group();
  isStill = false;
  readonly lieAt: LieAt = (x, z) => this.slides.footingAt(x, z) ?? lieOf(this.groundAt, x, z);
  private readonly turbos: Turbos;
  private readonly slides: Slides;
  private readonly hasSlides: boolean;

  constructor(level: Level, players: number, material: Material, vision: Vision, particles: Particles, private readonly groundAt: GroundAt, own = 0) {
    this.turbos = new Turbos(level, players, material, vision, particles, groundAt, own);
    this.slides = new Slides(level, players, material, vision, particles, groundAt);
    this.hasSlides = level.slides.length > 0;
    this.group.add(this.turbos.mesh, this.slides.group);
  }

  lifted(snapshot: Snapshot): Snapshot {
    if (!this.hasSlides) return snapshot;
    const places = snapshot.places.map((place) => {
      const footing = this.slides.footingAt(place.x, place.z);
      return footing ? { ...place, height: place.height + footing.lift, footing } : place;
    });
    return { ...snapshot, places };
  }

  react(event: SimEvent, { places }: Snapshot): void {
    this.slides.react(event, places);
  }

  update({ state, places }: Snapshot, seconds: number, delta: number, isOverview: boolean): void {
    this.turbos.mesh.visible = !isOverview;
    this.turbos.isStill = this.isStill;
    if (!isOverview) this.turbos.update(state, places, seconds, delta);
    this.slides.isStill = this.isStill;
    this.slides.update(state, places, seconds, delta, isOverview);
  }

  dispose(): void {
    this.turbos.dispose();
    this.slides.dispose();
    this.group.clear();
  }
}
