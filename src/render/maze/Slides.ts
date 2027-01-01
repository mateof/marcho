import { type BufferGeometry, InstancedMesh, Group, type Material, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EAST, NORTH, type Side, STEP_X, STEP_Z } from '../../sim/maze/grid';
import { placeOnSlide, sideOfSlide, SLIDE, type Slide } from '../../sim/slides';
import { MAZE } from '../../sim/tuning';
import type { Level, MatchState, SimEvent } from '../../sim/types';
import type { Place } from '../actors/Players';
import type { Footing } from '../actors/Tokens';
import { Owned } from '../core/Owned';
import { ShapeBuilder } from '../core/ShapeBuilder';
import type { Vision } from '../core/Vision';
import { DUST, KNOCK, type Particles, SPLASH } from '../effects/Particles';
import type { GroundAt } from './ground';
import { isOnSlide, ribbonShape, slideHeight, slideShape, type SlideRun } from './slideShapes';

const RIBBON_HEIGHT = 3.9;
const CRESTS = 9;
const FLOW = 5.4;
const SPRAY_EVERY = 0.07;
const CREST = 0xf4fdff;

interface Laid extends SlideRun {
  slide: Slide;
  side: Side;
  x: number;
  z: number;
  foot: number;
}

const UP = new Vector3(0, 1, 0);
const turnOf = (side: Side): number => -side * (Math.PI / 2);

function joined(shapes: BufferGeometry[]): BufferGeometry {
  if (shapes.length === 0) return new ShapeBuilder().box([1, 1, 1], CREST).build();
  const merged = mergeGeometries(shapes, false);
  if (!merged) throw new Error('The slides do not share the same attributes');
  for (const shape of shapes) shape.dispose();
  return merged;
}

export class Slides {
  readonly group = new Group();
  readonly ribbons: Mesh;
  isStill = false;
  private readonly owned = new Owned();
  private readonly laid: Laid[];
  private readonly bodies: Mesh;
  private readonly crests: InstancedMesh;
  private readonly sprays: number[];

  constructor(
    level: Level,
    players: number,
    material: Material,
    private readonly vision: Vision,
    private readonly particles: Particles,
    private readonly groundAt: GroundAt,
  ) {
    this.laid = level.slides.map((slide) => {
      const [mouth, foot] = [0, slide.path.length - 1].map((along) => {
        const { x, z } = placeOnSlide(level, slide, along, 0);
        return groundAt(x, z);
      });
      const length = (slide.path.length - 2) * MAZE.cell;
      return { slide, side: sideOfSlide(level.size, slide), ...placeOnSlide(level, slide, SLIDE.startsAt, 0), length, fall: mouth - foot, foot };
    });
    const bodies = this.laid.map((run) => {
      const { slide, side, x, z, foot } = run;
      const hand = side === EAST || side === NORTH ? 1 : -1;
      return slideShape(slide.kind, run, slide.bumps, hand).applyMatrix4(new Matrix4().makeRotationY(turnOf(side)).setPosition(x, foot, z));
    });
    this.bodies = new Mesh(this.owned.keep(joined(bodies)), material);
    this.bodies.receiveShadow = true;
    const ribbons = new ShapeBuilder();
    for (const { slide, side, x, z, length, foot, fall } of this.laid) ribbons.placed([x, foot + fall + RIBBON_HEIGHT, z], turnOf(side), (shape) => ribbonShape(shape, slide.kind, length));
    if (ribbons.isEmpty) ribbons.box([1, 1, 1], CREST);
    this.ribbons = new Mesh(this.owned.keep(ribbons.build()), material);
    this.ribbons.visible = false;
    const crest = new ShapeBuilder().box([0.16, 0.05, 0.6], CREST, { at: [0, 0, -0.26], turn: [0, 0.5, 0] }, 0.01).box([0.16, 0.05, 0.6], CREST, { at: [0, 0, 0.26], turn: [0, -0.5, 0] }, 0.01);
    const waters = this.laid.filter(({ slide }) => slide.kind === 'water').length;
    this.crests = this.owned.keep(new InstancedMesh(this.owned.keep(crest.build()), material, Math.max(1, waters * CRESTS)));
    this.crests.frustumCulled = false;
    this.sprays = Array.from({ length: players }, () => 0);
    this.group.add(this.bodies, this.crests, this.ribbons);
  }

  footingAt(x: number, z: number): Footing | null {
    for (const run of this.laid) {
      const { side, x: fromX, z: fromZ, foot } = run;
      const [gapX, gapZ] = [x - fromX, z - fromZ];
      const across = Math.abs(gapX * STEP_Z[side]) + Math.abs(gapZ * STEP_X[side]);
      if (across > MAZE.cell / 2) continue;
      const down = gapX * STEP_X[side] + gapZ * STEP_Z[side];
      if (!isOnSlide(run, down)) continue;
      const y = foot + slideHeight(run, down);
      const slope = down > 0 && down < run.length ? (slideHeight(run, down + 0.1) - slideHeight(run, down - 0.1)) / 0.2 : 0;
      return { y, lift: y - this.groundAt(x, z), alongX: slope * STEP_X[side], alongZ: slope * STEP_Z[side] };
    }
    return null;
  }

  react(event: SimEvent, places: readonly Place[]): void {
    if (event.type !== 'slideStarts' && event.type !== 'slideBumps' && event.type !== 'slideEnds') return;
    const { x, z, footing } = places[event.player];
    const floor = footing?.y ?? this.groundAt(x, z);
    if (!this.vision.sees(x, z)) return;
    const isWater = this.laid[event.slide]?.slide.kind === 'water';
    if (event.type === 'slideBumps') this.particles.burst({ ...(isWater ? SPLASH : KNOCK), x, y: floor + 0.6, z, floor, count: 7 });
    else if (event.type === 'slideEnds' || isWater) this.particles.burst({ ...(isWater ? SPLASH : DUST), x, y: floor + 0.2, z, floor, count: isWater ? 18 : 12 });
  }

  update({ players }: MatchState, places: readonly Place[], seconds: number, delta: number, isOverview: boolean): void {
    this.bodies.visible = !isOverview && this.laid.length > 0;
    this.ribbons.visible = isOverview && this.laid.length > 0;
    this.flow(isOverview ? [] : this.laid.filter(({ slide }) => slide.kind === 'water'), this.isStill ? 0 : seconds);
    if (this.isStill) return;
    players.forEach(({ slide }, index) => {
      if (!slide || this.laid[slide.slide]?.slide.kind !== 'water' || slide.seatTicks > 0) return;
      this.sprays[index] += delta;
      const { x, z, footing } = places[index];
      if (this.sprays[index] < SPRAY_EVERY || !this.vision.sees(x, z)) return;
      this.sprays[index] = 0;
      const floor = footing?.y ?? this.groundAt(x, z);
      this.particles.burst({ ...SPLASH, x, y: floor + 0.15, z, floor, count: 2 });
    });
  }

  private flow(waters: readonly Laid[], seconds: number): void {
    const matrix = new Matrix4();
    let shown = 0;
    for (const run of waters) {
      const { side, x, z, length, foot } = run;
      if (!this.vision.sees(x + (STEP_X[side] * length) / 2, z + (STEP_Z[side] * length) / 2, length)) continue;
      const turn = new Quaternion().setFromAxisAngle(UP, turnOf(side));
      for (let crest = 0; crest < CRESTS; crest++) {
        const u = 0.6 + ((crest * (length / CRESTS) + seconds * FLOW) % (length - 0.7));
        const lane = ((crest % 3) - 1) * 0.42;
        const at = new Vector3(x + STEP_X[side] * u + STEP_Z[side] * lane, 0, z + STEP_Z[side] * u + STEP_X[side] * lane);
        at.y = foot + slideHeight(run, u) + 0.04;
        this.crests.setMatrixAt(shown, matrix.compose(at, turn, new Vector3(1, 1, 0.8)));
        shown += 1;
      }
    }
    this.crests.count = shown;
    this.crests.visible = shown > 0;
    this.crests.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
