import { InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import type { Level } from '../../sim/types';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { STEP_X, STEP_Z } from '../../sim/maze/grid';
import { exitPlace } from './Exits';

const PERCHES: readonly (readonly [across: number, out: number])[] = [[-1.5, 7.4], [1.35, 8.6], [-3.9, 7.2], [0.4, 11.4]];
const FLIGHT_SECONDS = 4.5;
const FLIGHT_HEIGHT = 3.4;
const UP = new Vector3(0, 1, 0);

function gull(): ShapeBuilder {
  const shape = new ShapeBuilder();
  shape.ball(0.3, 0xfffaf0, { at: [0, 0.42, 0], scale: [0.72, 0.7, 1.25] }, 7, 5);
  shape.ball(0.17, 0xfffaf0, { at: [0, 0.75, 0.27] }, 6, 5);
  shape.cone(0.06, 0.2, 4, 0xf0a13c, { at: [0, 0.73, 0.5], turn: [Math.PI / 2, 0, 0] });
  for (const side of [-1, 1]) {
    shape.box([0.09, 0.2, 0.62], 0x8e9bb0, { at: [side * 0.22, 0.47, -0.1], turn: [0.12, 0, side * 0.3] }, 0.03);
    shape.box([0.05, 0.24, 0.05], 0xf0a13c, { at: [side * 0.09, 0.12, 0] }, 0.01);
    shape.ball(0.03, 0x1b1230, { at: [side * 0.12, 0.79, 0.36] }, 4, 3);
  }
  shape.box([0.2, 0.06, 0.26], 0x2d2440, { at: [0, 0.46, -0.46] }, 0.02);
  return shape;
}

export function liftAt(since: number): number {
  return since < 0 || since >= FLIGHT_SECONDS ? 0 : Math.sin((since / FLIGHT_SECONDS) * Math.PI) ** 0.7;
}

export class Gulls {
  readonly mesh: InstancedMesh;
  private readonly scaredAt: number[];

  constructor(
    private readonly level: Level,
    material: Material,
  ) {
    this.mesh = new InstancedMesh(gull().build(), material, level.exits.length * PERCHES.length);
    this.mesh.frustumCulled = false;
    this.scaredAt = level.exits.map(() => -Infinity);
  }

  scare(exit: number, seconds: number): void {
    this.scaredAt[exit] = seconds;
  }

  update(seconds: number): void {
    const matrix = new Matrix4();
    const turn = new Quaternion();
    const size = new Vector3(1.25, 1.25, 1.25);
    this.level.exits.forEach((exit, gate) => {
      const isEastWest = STEP_X[exit.side] !== 0;
      PERCHES.forEach(([across, out], perch) => {
        const { x, z } = exitPlace(this.level, exit, out - 1.6);
        const lift = liftAt(seconds - this.scaredAt[gate] - perch * 0.12);
        const mood = seconds * 0.8 + perch * 2.3 + gate;
        const hop = Math.max(0, Math.sin(mood * 5)) * (Math.sin(mood) > 0.55 ? 0.16 : 0);
        const round = lift * (seconds * 1.6 + perch);
        const heading = Math.sin(Math.floor(mood / 2) * 2.4) * 1.4 + STEP_Z[exit.side] * 0.3 + round;
        const swing = lift * 2.2;
        const place = new Vector3(
          x + (isEastWest ? 0 : across) + Math.sin(round) * swing,
          hop + lift * FLIGHT_HEIGHT + (perch === 3 ? 0.1 : 0),
          z + (isEastWest ? across : 0) + Math.cos(round) * swing,
        );
        this.mesh.setMatrixAt(gate * PERCHES.length + perch, matrix.compose(place, turn.setFromAxisAngle(UP, heading), size));
      });
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
