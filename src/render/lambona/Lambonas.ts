import { Color, Euler, Group, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import type { Gull, Level, MatchState, SimEvent } from '../../sim/types';
import { GULLS } from '../../sim/tuning';
import { BODY_ROOM, type Vision } from '../core/Vision';
import { type GroundAt, groundOf, lieOf } from '../maze/ground';
import { type FallMark, FallMarks } from './FallMarks';
import { type At, fallShare, type Flight, flightOf, isAiming, type Mood, gullSide } from './flight';
import type { Mess } from './Mess';
import { dollop, lambona, panel, SHOULDER } from './shapes';

export const LAMBONA_SIZE = 1.1;
const WING_LENGTH = 1.05;
const DROP_SIZE = 0.3;
const LANDS_AT = 1.05;
const RIVAL_ALPHA = 0.4;
const PUDDLE_SECONDS = 3.5;
const WING_COLOUR = new Color(0xc3cde2);
const CLOTH_COLOUR = new Color(0x7fd0ee);
const SETTLES = 6;
const FULL = new Vector3(1, 1, 1);
const FACE = new Vector3(-0.12, 0.62, 0.78);

interface Visit {
  mood: Mood;
  side: number;
  from: At;
  bird: Flight | null;
  ground: number;
  phase: Gull['phase'];
}

interface Puddle {
  x: number;
  z: number;
  until: number;
}

const coveringTurn = (): Quaternion => {
  const along = FACE.clone().sub(SHOULDER).normalize();
  const normal = new Vector3(0, 0, 1).addScaledVector(along, -along.z).normalize();
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(along, normal, along.clone().cross(normal)));
};

class Copies {
  readonly mesh: InstancedMesh;
  private count = 0;

  constructor(...[geometry, material, most]: ConstructorParameters<typeof InstancedMesh>) {
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.count = 0;
  }

  add(matrix: Matrix4, color?: Color): void {
    this.mesh.setMatrixAt(this.count, matrix);
    if (color) this.mesh.setColorAt(this.count, color);
    this.count += 1;
  }

  show(): void {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.count = 0;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}

export class Lambonas {
  readonly group = new Group();
  isStill = false;
  private readonly bodies: Copies;
  private readonly panels: Copies;
  private readonly cream: Copies;
  private readonly marks: FallMarks;
  private readonly visits: Visit[];
  private readonly puddles: (Puddle | null)[];
  private readonly covering = coveringTurn();
  private readonly groundAt: GroundAt;
  private seconds = 0;

  constructor(
    private readonly level: Level,
    players: number,
    material: Material,
    private readonly vision: Vision,
    private readonly own = 0,
  ) {
    this.groundAt = groundOf(level);
    this.bodies = new Copies(lambona(), material, players);
    this.panels = new Copies(panel(), material, players * 3);
    this.cream = new Copies(dollop(), material, players * 3);
    this.marks = new FallMarks(players * 2);
    this.visits = Array.from({ length: players }, () => ({ mood: 'innocent', side: 1, from: { x: 0, y: 0, z: 0 }, bird: null, ground: 0, phase: 'away' }));
    this.puddles = this.visits.map(() => null);
    this.group.add(this.bodies.mesh, this.panels.mesh, this.cream.mesh, this.marks.mesh);
  }

  react(event: SimEvent, gulls: readonly Gull[]): void {
    if (event.type === 'gullWarns') this.visits[event.player].mood = 'innocent';
    else if (event.type === 'splat') this.visits[event.player].mood = 'laughing';
    else if (event.type === 'gullMisses') {
      this.visits[event.player].mood = 'ashamed';
      const { x, z } = gulls[event.player];
      this.puddles[event.player] = { x, z, until: this.seconds + PUDDLE_SECONDS };
    }
  }

  whereOwnIs(): Flight | null {
    return this.visits[this.own].bird;
  }

  update(gulls: readonly Gull[], { sky }: MatchState, messes: readonly (Mess | null)[], seconds: number): void {
    const settling = Math.min(1, (seconds - this.seconds) * SETTLES);
    this.seconds = seconds;
    const marks: FallMark[] = [];
    gulls.forEach((gull, index) => {
      const visit = this.visits[index];
      const isStarting = gull.phase === 'following' && visit.phase !== 'following';
      if (isStarting) visit.side = gullSide(sky, gull.target);
      if (gull.phase === 'leaving' && visit.phase !== 'leaving') visit.from = visit.bird ?? { x: gull.x, y: 0, z: gull.z };
      visit.phase = gull.phase;
      const ground = this.groundAt(gull.x, gull.z);
      visit.ground = isStarting ? ground : visit.ground + (ground - visit.ground) * settling;
      visit.bird = gull.phase === 'away' ? null : flightOf(gull, { ...visit, seconds: seconds + index, isStill: this.isStill });
      if (visit.bird && (index === this.own || this.vision.sees(gull.x, gull.z, BODY_ROOM))) {
        const bird = { ...visit.bird, y: visit.bird.y + visit.ground };
        this.drawBird(bird);
        if (isAiming(gull)) marks.push(this.shadowOf(gull, index === this.own ? 1 : RIVAL_ALPHA));
        if (gull.phase === 'falling') this.drawDrop(gull, bird);
      }
    });
    this.puddles.forEach((puddle, index) => {
      if (!puddle) return;
      const left = puddle.until - seconds;
      if (left <= 0) this.puddles[index] = null;
      else marks.push({ x: puddle.x, z: puddle.z, kind: 'puddle', settled: 1, filled: 1, alpha: Math.min(1, left * 2), sway: 0, lie: lieOf(this.groundAt, puddle.x, puddle.z) });
    });
    for (const mess of messes) {
      if (!mess) continue;
      for (const stain of mess.stains()) this.cream.add(stain);
      const cloth = mess.cloth();
      if (cloth) this.panels.add(cloth, CLOTH_COLOUR);
    }
    for (const copies of [this.bodies, this.panels, this.cream]) copies.show();
    this.marks.update(marks);
  }

  private shadowOf(gull: Gull, strength: number): FallMark {
    const { x, z, phase, ticksLeft } = gull;
    const following = phase === 'following' ? 1 - ticksLeft / GULLS.followTicks : 1;
    const settled = phase === 'following' ? Math.max(0, following - 0.75) * 1.6 : Math.min(1, 0.4 + fallShare(this.level, gull) * 4);
    return { x, z, kind: 'shadow', settled, filled: fallShare(this.level, gull), alpha: Math.min(1, following * 6) * strength, sway: this.isStill ? 0 : Math.sin(this.seconds * 17), lie: lieOf(this.groundAt, x, z) };
  }

  private drawDrop({ x, z, ticksLeft }: Gull, from: At): void {
    const fallen = (1 - ticksLeft / GULLS.fallTicks) ** 2;
    const place = new Vector3(from.x, from.y, from.z).lerp(new Vector3(x, this.groundAt(x, z) + LANDS_AT, z), fallen);
    this.cream.add(new Matrix4().compose(place, new Quaternion(), new Vector3(DROP_SIZE, DROP_SIZE * 2.4, DROP_SIZE)));
  }

  private drawBird({ x, y, z, heading, pitch, roll, flap, cover }: Flight): void {
    const body = new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(pitch, heading, roll, 'YXZ')), FULL.clone().multiplyScalar(LAMBONA_SIZE));
    this.bodies.add(body);
    const long = new Vector3(WING_LENGTH, 1, 1);
    const left = new Quaternion().setFromEuler(new Euler(0, 0, flap)).slerp(this.covering, cover);
    this.panels.add(body.clone().multiply(new Matrix4().compose(SHOULDER, left, long)), WING_COLOUR);
    const right = new Quaternion().setFromEuler(new Euler(0, Math.PI, flap - cover * 0.6, 'YXZ'));
    this.panels.add(body.clone().multiply(new Matrix4().compose(new Vector3(-SHOULDER.x, SHOULDER.y, SHOULDER.z), right, long)), WING_COLOUR);
  }

  dispose(): void {
    for (const part of [this.bodies, this.panels, this.cream, this.marks]) part.dispose();
    this.group.removeFromParent();
  }
}
