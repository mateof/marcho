import { Group } from 'three';
import { HAZARD_VARIANTS } from '../../sim/hazards';
import { centreX, centreZ } from '../../sim/space';
import type { Level, MatchState } from '../../sim/types';
import type { Vision } from '../core/Vision';
import type { Standing } from '../maze/WallLowering';
import { hazardExtras, stateExtras, type WorldEvent } from '../neighbours';
import { lookOfHazard } from '../roles';
import { poseOfHazard } from './clock';
import { DangerMats, threatOf } from './DangerMats';
import { createHazardModel, type HazardModel, type ModelKit, throwOf } from './models';

const MARGIN = 3.4;
const BODY_REACH = 1;
const GESTURE_SECONDS = 1.4;
const GESTURES: Partial<Record<WorldEvent['type'], string>> = { greet: 'pat', caught: 'stop' };

export class HazardStage {
  readonly group = new Group();
  readonly models: HazardModel[] = [];
  private readonly mats: DangerMats;
  private readonly gestures = new Map<number, { name: string; seconds: number }>();

  constructor(
    private readonly level: Level,
    private readonly vision: Vision,
    private readonly kit: ModelKit,
  ) {
    this.mats = new DangerMats(level.size, level.hazards, vision.uniforms);
    this.group.add(this.mats.mesh);
  }

  *build(): Generator<number, void> {
    const { hazards, size } = this.level;
    for (const [index, hazard] of hazards.entries()) {
      const model = createHazardModel(hazard, this.kit);
      model.group.position.set(centreX(size, hazard.cell), 0, centreZ(size, hazard.cell));
      model.group.visible = false;
      this.models.push(model);
      this.group.add(model.group);
      yield (index + 1) / hazards.length;
    }
  }

  react(event: WorldEvent): void {
    const name = GESTURES[event.type];
    if (name && 'hazard' in event && event.hazard !== null) this.gestures.set(event.hazard, { name, seconds: 0 });
  }

  update(state: MatchState, seconds: number, delta: number, sight: number): Standing[] {
    this.mats.mesh.visible = sight > 0;
    const bodies: Standing[] = [];
    const movers = new Map(stateExtras(state).movers?.map((mover) => [mover.hazard, mover]));
    this.models.forEach((model, index) => {
      const mover = movers.get(index);
      if (mover && model.rides) {
        model.group.position.set(mover.x, 0, mover.z);
        model.group.rotation.y = Math.atan2(mover.facingX, mover.facingZ) - model.group.children[0].rotation.y;
      }
      const { x, z } = model.group.position;
      const isNear = sight > 0 && this.vision.sees(x, z, Math.min(MARGIN, sight - this.vision.radius));
      model.group.visible = isNear;
      if (!isNear) return;
      const pose = poseOfHazard(this.level, state, index);
      const gesture = this.gestures.get(index);
      if (gesture) {
        gesture.seconds += delta;
        if (gesture.seconds >= GESTURE_SECONDS) this.gestures.delete(index);
      }
      model.update({ pose, seconds: gesture?.seconds ?? seconds, delta, gesture: gesture?.name ?? null, mover });
      if ((hazardExtras(this.level.hazards[index]).track?.length ?? 0) > 1) this.mats.hide(index);
      else {
        const [grown, solid] = threatOf(pose, HAZARD_VARIANTS[this.level.hazards[index].variant].activeTicks);
        const heading = throwOf(lookOfHazard(this.level.hazards[index]) ?? {}, pose) * (this.level.hazards[index].axis === 'x' ? 1 : -1);
        this.mats.show(index, grown, solid, heading);
      }
      const { axis } = this.level.hazards[index];
      const { across } = model.body;
      bodies.push(axis === 'x' ? { x, z: z + across, reach: BODY_REACH - Math.min(0, across) } : { x: x + across, z, reach: BODY_REACH });
    });
    return bodies;
  }

  dispose(): void {
    for (const model of this.models) model.dispose();
    this.mats.dispose();
    this.group.removeFromParent();
  }
}
