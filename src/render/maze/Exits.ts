import { AdditiveBlending, type BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial } from 'three';
import { STEP_X, STEP_Z } from '../../sim/maze/grid';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Exit, Level } from '../../sim/types';
import type { Shot } from '../CameraRig';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import { ShapeBuilder, type Triple } from '../core/ShapeBuilder';
import { createToyMaterial } from '../core/toyMaterial';
import { type GroundAt, groundOf } from './ground';

const BOARD_OUT = [3.4, 3.4, 3.4, 2.2] as const;
const BOARD_UP = 2.3;
const BOARD_ASIDE = 3.7;
const OVERVIEW_BOARD = 1.7;
const UPRIGHT_BOARD = { size: 1.35, out: 1.95 };
const ROOMY_BOARD = { size: 2.3, out: 3.6 };
export const UPRIGHT_ROOM = 3.5;
const BEACON_HEIGHT = 16;
export const BEACONS_LIT_AT = 9000;

export function exitPlace({ size }: Pick<Level, 'size'>, { cell, side }: Pick<Exit, 'cell' | 'side'>, out: number): { x: number; z: number } {
  const reach = MAZE.cell / 2 + out;
  return { x: centreX(size, cell) + STEP_X[side] * reach, z: centreZ(size, cell) + STEP_Z[side] * reach };
}

function gate(shape: ShapeBuilder, level: Level, exit: Exit): void {
  const { x, z } = exitPlace(level, exit, 0.75);
  const isEastWest = STEP_X[exit.side] !== 0;
  const turn = isEastWest ? Math.PI / 2 : 0;
  const put = (across: number, y: number): Triple => (isEastWest ? [x, y, z - across] : [x + across, y, z]);
  const span = MAZE.corridor / 2 + 0.36;
  for (const side of [-1, 1]) {
    shape.box([0.72, 2.1, 0.9], PALETTE.cal, { at: put(side * span, 1.05), turn: [0, turn, 0] }, 0.1);
    shape.box([0.86, 0.3, 1.04], PALETTE.ember, { at: put(side * span, 0.3), turn: [0, turn, 0] }, 0.06);
    shape.ball(0.3, PALETTE.ember, { at: put(side * span, 2.34) }, 8, 5);
  }
  if (exit.kind === 'long') {
    shape.box([span * 2 + 0.7, 0.34, 0.7], PALETTE.panel, { at: put(0, 2.2), turn: [0, turn, 0] }, 0.08);
  } else if (exit.kind === 'middle') {
    for (let step = 0; step < 7; step++) {
      const lean = ((step + 0.5) / 7) * Math.PI;
      const at = put(Math.cos(lean) * span, 1.95 + Math.sin(lean) * 0.85);
      shape.box([0.4, 0.86, 0.72], step % 2 ? PALETTE.ember : PALETTE.panel, { at, turn: isEastWest ? [-lean, turn, 0] : [0, 0, lean] }, 0.05);
    }
  } else {
    shape.box([span * 2 + 0.7, 0.5, 0.8], PALETTE.panel, { at: put(0, 2.3), turn: [0, turn, 0] }, 0.08);
    for (const across of [-1.3, -0.43, 0.43, 1.3]) shape.box([0.5, 0.36, 0.84], PALETTE.ember, { at: put(across, 2.7), turn: [0, turn, 0] }, 0.05);
    for (const side of [-1, 1]) shape.cone(0.6, 0.9, 4, PALETTE.danger, { at: put(side * span, 2.9), turn: [0, Math.PI / 4, 0] });
  }
}

function board(knots: number): BufferGeometry {
  const shape = new ShapeBuilder();
  shape.box([4.5, 1.9, 0.18], PALETTE.cal, {}, 0.1);
  shape.box([4.16, 1.56, 0.2], PALETTE.panel, { at: [0, 0, 0.02] }, 0.06);
  shape.rod([-1.95, 0, 0.2], [1.95, 0, 0.2], 0.11, 6, PALETTE.cal);
  for (let knot = 0; knot < knots; knot++) {
    const x = (knot - (knots - 1) / 2) * 1.22;
    shape.ball(0.5, PALETTE.ember, { at: [x, 0, 0.28], glow: 0.25 }, 10, 7);
    for (const lean of [-0.6, 0, 0.6]) shape.ring(0.46, 0.05, 0xffc27a, { at: [x, 0, 0.3], turn: [0, lean, lean * 0.6], glow: 0.2 }, 10, 3);
  }
  return shape.build();
}

export class Exits {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly boards: { mesh: Mesh; exit: Exit }[] = [];
  private readonly groundAt: GroundAt;
  private readonly beacons: InstancedMesh<CylinderGeometry, MeshBasicMaterial>;

  constructor(private readonly level: Level) {
    const material = this.owned.keep(createToyMaterial());
    this.groundAt = groundOf(level);
    const gates = new ShapeBuilder();
    for (const exit of level.exits) {
      const { x, z } = exitPlace(level, exit, 0.75);
      gates.placed([0, this.groundAt(x, z), 0], 0, (part) => gate(part, level, exit));
    }
    const gateMesh = new Mesh(this.owned.keep(gates.build({ floor: 0.7, reach: 1.4 })), material);
    gateMesh.castShadow = true;
    this.group.add(gateMesh);
    for (const exit of level.exits) {
      const mesh = new Mesh(this.owned.keep(board(exit.knots)), material);
      this.boards.push({ mesh, exit });
      this.group.add(mesh);
    }
    const cone = this.owned.keep(new CylinderGeometry(3.4, 1.1, BEACON_HEIGHT, 14, 1, true));
    const light = this.owned.keep(
      new MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, side: DoubleSide }),
    );
    this.beacons = this.owned.keep(new InstancedMesh(cone, light, level.exits.length));
    level.exits.forEach((exit, index) => {
      const { x, z } = exitPlace(level, exit, 0.75);
      this.beacons.setMatrixAt(index, new Matrix4().makeTranslation(x, this.groundAt(x, z) + BEACON_HEIGHT / 2, z));
    });
    this.beacons.visible = false;
    this.group.add(this.beacons);
  }

  update(overview: number, tick: number, { tilt }: Shot, isTall: boolean): void {
    const aside = BOARD_ASIDE * (1 - overview);
    for (const { mesh, exit } of this.boards) {
      const isEastWest = STEP_X[exit.side] !== 0;
      const near = { size: 1, out: BOARD_OUT[exit.side] };
      const far = !isTall ? { size: OVERVIEW_BOARD, out: near.out } : isEastWest ? UPRIGHT_BOARD : ROOMY_BOARD;
      const { x, z } = exitPlace(this.level, exit, near.out + (far.out - near.out) * overview);
      mesh.scale.setScalar(near.size + (far.size - near.size) * overview);
      mesh.position.set(isEastWest ? x : x + aside, this.groundAt(x, z) + BOARD_UP, isEastWest ? z - aside : z);
      mesh.rotation.set(-tilt, 0, isTall && isEastWest ? (Math.PI / 2) * overview : 0);
    }
    const lit = Math.min(1, Math.max(0, (tick - BEACONS_LIT_AT) / 90));
    this.beacons.visible = lit > 0;
    this.beacons.material.opacity = lit * 0.2;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
