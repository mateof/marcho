import { Euler, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import type { Level, MatchState } from '../../sim/types';
import type { Place } from '../actors/Players';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { type Particles, STEAM } from '../effects/Particles';
import type { GroundAt } from './ground';

const PUFF_EVERY = 0.45;
const TRAIL_EVERY = 0.11;
const TRAIL_BEHIND = 0.7;
const SPOUT_HEIGHT = 1.55;
const TIPPED = 1.35;
const TIP_SPEED = 6;
const ENAMEL = 0x2468b4;
const SIZE = 1.3;
const STOOL = 0x9a6238;
const COFFEE = 0x3b1f14;

function pot(): ShapeBuilder {
  return new ShapeBuilder()
    .cylinder(0.62, 0.62, 0.03, 14, PALETTE.ink, { at: [0, 0.03, 0] })
    .cylinder(0.5, 0.44, 0.16, 9, STOOL, { at: [0, 0.2, 0] })
    .rod([-0.3, 0, -0.2], [-0.24, 0.16, -0.16], 0.06, 5, STOOL)
    .rod([0.3, 0, -0.2], [0.24, 0.16, -0.16], 0.06, 5, STOOL)
    .rod([0, 0, 0.36], [0, 0.16, 0.28], 0.06, 5, STOOL)
    .cylinder(0.27, 0.4, 0.62, 10, ENAMEL, { at: [0, 0.59, 0] })
    .cylinder(0.41, 0.41, 0.08, 10, PALETTE.cal, { at: [0, 0.32, 0] })
    .cylinder(0.3, 0.3, 0.07, 10, PALETTE.cal, { at: [0, 0.91, 0] })
    .cone(0.27, 0.2, 10, ENAMEL, { at: [0, 1.04, 0] })
    .ball(0.075, PALETTE.cal, { at: [0, 1.18, 0] }, 6, 4)
    .rod([0.28, 0.5, 0], [0.66, 0.92, 0], 0.085, 6, ENAMEL)
    .cylinder(0.07, 0.07, 0.03, 6, COFFEE, { at: [0.68, 0.94, 0], turn: [0, 0, -0.75] })
    .ring(0.23, 0.05, PALETTE.ink, { at: [-0.42, 0.62, 0] }, 9, 4);
}

export class Turbos {
  readonly mesh: InstancedMesh;
  isStill = false;
  private readonly owned = new Owned();
  private readonly tips: number[];
  private readonly trails: number[];
  private sincePuff = 0;

  constructor(
    private readonly level: Level,
    players: number,
    material: Material,
    private readonly vision: Vision,
    private readonly particles: Particles,
    private readonly groundAt: GroundAt,
    private readonly own = 0,
  ) {
    const { turbos } = level;
    this.mesh = this.owned.keep(new InstancedMesh(this.owned.keep(pot().build({ floor: 0.55, reach: 0.5 })), material, Math.max(1, turbos.length)));
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.tips = turbos.map(() => 0);
    this.trails = Array.from({ length: players }, () => 0);
  }

  update(state: MatchState, places: readonly Place[], seconds: number, delta: number): void {
    this.sincePuff += delta;
    const puffs = !this.isStill && this.sincePuff >= PUFF_EVERY;
    if (puffs) this.sincePuff = 0;
    const matrix = new Matrix4();
    let shown = 0;
    this.level.turbos.forEach(({ x, z }, index) => {
      const isSpent = state.players[this.own].sips.some(({ turbo }) => turbo === index);
      this.tips[index] += ((isSpent ? 1 : 0) - this.tips[index]) * Math.min(1, delta * TIP_SPEED);
      if (!this.vision.sees(x, z, BODY_ROOM)) return;
      const y = this.groundAt(x, z);
      const rattle = isSpent || this.isStill ? 0 : Math.sin(seconds * 26 + index) * 0.045 * Math.max(0, Math.sin(seconds * 3 + index));
      const turn = new Quaternion().setFromEuler(new Euler(0, 0.5, this.tips[index] * TIPPED + rattle));
      this.mesh.setMatrixAt(shown, matrix.compose(new Vector3(x, y + this.tips[index] * 0.3, z), turn, new Vector3(SIZE, SIZE, SIZE)));
      shown += 1;
      if (puffs && !isSpent) this.particles.burst({ ...STEAM, x, y: y + SPOUT_HEIGHT, z, floor: y });
    });
    this.mesh.count = shown;
    this.mesh.visible = shown > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.trail(state, places, delta);
  }

  private trail({ players }: MatchState, places: readonly Place[], delta: number): void {
    players.forEach(({ effects, vx, vz, facingX, facingZ }, index) => {
      if (effects.rush === 0 || this.isStill || Math.abs(vx) + Math.abs(vz) === 0) return;
      this.trails[index] += delta;
      if (this.trails[index] < TRAIL_EVERY) return;
      this.trails[index] = 0;
      const { x, z, height } = places[index];
      if (!this.vision.sees(x, z)) return;
      const floor = this.groundAt(x, z);
      this.particles.burst({ ...STEAM, x: x - facingX * TRAIL_BEHIND, y: floor + height + 1, z: z - facingZ * TRAIL_BEHIND, floor });
    });
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
