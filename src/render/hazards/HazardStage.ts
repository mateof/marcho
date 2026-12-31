import { Group } from 'three';
import { HAZARD_VARIANTS } from '../../sim/hazards';
import { centreX, centreZ } from '../../sim/space';
import type { Level, MatchState, Mover, SimEvent } from '../../sim/types';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { type GroundAt, groundOf, lieOf } from '../maze/ground';
import type { Standing } from '../maze/WallLowering';
import { lookInMap, lookOfHazard } from '../roles';
import { isOnTheRoad, poseOfHazard } from './clock';
import { DangerMats, DEPTH, lengthOfMat, threatOf } from './DangerMats';
import { InkedOutlines, type Outline } from './InkedOutlines';
import { createHazardModel, type HazardModel, type ModelKit, throwOf } from './models';

const BODY_REACH = 1;
const GESTURE_SECONDS = 1.4;
const ARRIVAL_PACE = 5;
const GESTURES: Partial<Record<SimEvent['type'], string>> = { greet: 'pat', caught: 'stop' };

export class HazardStage {
  readonly group = new Group();
  readonly models: HazardModel[] = [];
  isInked = false;
  private readonly mats: DangerMats;
  private readonly outlines: InkedOutlines;
  private readonly groundAt: GroundAt;
  private readonly presence: number[];
  private readonly gestures = new Map<number, { name: string; seconds: number }>();

  constructor(
    private readonly level: Level,
    private readonly vision: Vision,
    private readonly kit: ModelKit,
  ) {
    this.presence = level.hazards.map(({ track }) => (track.length > 0 ? 0 : 1));
    this.groundAt = groundOf(level);
    this.mats = new DangerMats(level.size, level.hazards, this.groundAt);
    this.outlines = new InkedOutlines(level.hazards.length);
    this.group.add(this.mats.mesh, this.outlines.mesh);
  }

  *build(): Generator<number, void> {
    const { hazards, size } = this.level;
    for (const [index, hazard] of hazards.entries()) {
      const model = createHazardModel(hazard, this.kit, lookInMap(hazard, this.level.map));
      const [x, z] = [centreX(size, hazard.cell), centreZ(size, hazard.cell)];
      model.group.position.set(x, this.groundAt(x, z), z);
      model.group.visible = false;
      this.models.push(model);
      this.group.add(model.group);
      yield (index + 1) / hazards.length;
    }
  }

  react(event: SimEvent): void {
    const name = GESTURES[event.type];
    if (name && 'hazard' in event && event.hazard !== null) this.gestures.set(event.hazard, { name, seconds: 0 });
  }

  update(state: MatchState, roaming: readonly Mover[], seconds: number, delta: number, grown = 1): Standing[] {
    this.mats.mesh.visible = grown > 0;
    const bodies: Standing[] = [];
    const outlines: Outline[] = [];
    const movers = new Map(roaming.map((mover) => [mover.hazard, mover]));
    this.models.forEach((model, index) => {
      const { track, axis, variant } = this.level.hazards[index];
      const mover = movers.get(index);
      const pose = poseOfHazard(this.level, state, index);
      const isTraveller = track.length > 0;
      const isHere = !isTraveller || (mover !== undefined && isOnTheRoad(mover, pose));
      if (isTraveller) this.presence[index] = Math.max(0, Math.min(1, this.presence[index] + (isHere ? delta : -delta) * ARRIVAL_PACE));
      model.group.scale.setScalar(Math.max(0.01, this.presence[index] * grown));
      if (mover && model.rides && isHere) {
        model.group.position.set(mover.x, this.groundAt(mover.x, mover.z), mover.z);
        model.group.rotation.y = Math.atan2(mover.facingX, mover.facingZ) - model.group.children[0].rotation.y;
      }
      const { x, z } = model.group.position;
      const isNear = this.presence[index] > 0 && grown > 0 && this.vision.sees(x, z, Math.max(model.reach, BODY_ROOM));
      model.group.visible = isNear;
      if (isTraveller) this.mats.hide(index);
      else {
        const [spread, solid] = threatOf(pose, HAZARD_VARIANTS[variant].activeTicks);
        const heading = throwOf(lookOfHazard(this.level.hazards[index]) ?? {}, pose) * (axis === 'x' ? 1 : -1);
        this.mats.show(index, spread, solid, heading);
      }
      if (!isNear) return;
      if (this.isInked && pose.stage !== 'idle') {
        const long = isTraveller ? model.reach * 2 : lengthOfMat(this.level.hazards[index]);
        const [width, depth] = axis === 'x' || isTraveller ? [long, isTraveller ? long : DEPTH] : [DEPTH, long];
        outlines.push({ x, z, width, depth, lie: lieOf(this.groundAt, x, z) });
      }
      const gesture = this.gestures.get(index);
      if (gesture) {
        gesture.seconds += delta;
        if (gesture.seconds >= GESTURE_SECONDS) this.gestures.delete(index);
      }
      model.update({ pose, seconds: gesture?.seconds ?? seconds, delta, gesture: gesture?.name ?? null, mover });
      const { across } = model.body;
      bodies.push(axis === 'x' ? { x, z: z + across, reach: BODY_REACH - Math.min(0, across) } : { x: x + across, z, reach: BODY_REACH });
    });
    this.outlines.update(outlines);
    return bodies;
  }

  dispose(): void {
    for (const model of this.models) model.dispose();
    this.mats.dispose();
    this.outlines.dispose();
    this.group.removeFromParent();
  }
}
