import { CircleGeometry, Color, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';
import type { MatchState } from '../../sim/types';
import type { Place } from '../actors/Players';
import { Owned } from '../core/Owned';
import { type GroundAt, lieOf } from '../maze/ground';

const PAINTS = [0xf0524a, 0x17a5b8, 0xffb81f].map((paint) => new Color(paint));
const TRACKS = 72;
const TRACKS_PER_DIP = 9;
const STRIDE = 0.62;
const APART = 0.36;
const FADE_SECONDS = 9;
const SHAPE = { width: 0.17, length: 0.3, height: 0.034 };
const UP = new Vector3(0, 1, 0);

interface Track {
  at: Vector3;
  turn: Quaternion;
  size: number;
  born: number;
}

interface Walker {
  x: number;
  z: number;
  left: number;
}

export class PaintTracks {
  readonly mesh: InstancedMesh;
  private readonly owned = new Owned();
  private readonly tracks: Track[] = Array.from({ length: TRACKS }, () => ({ at: new Vector3(), turn: new Quaternion(), size: 0, born: -Infinity }));
  private readonly walkers: Walker[];
  private next = 0;

  constructor(
    players: number,
    private readonly groundAt: GroundAt = () => 0,
  ) {
    const shape = this.owned.keep(new CircleGeometry(1, 8).rotateX(-Math.PI / 2));
    const paint = this.owned.keep(new MeshBasicMaterial({ polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mesh = this.owned.keep(new InstancedMesh(shape, paint, TRACKS));
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.walkers = Array.from({ length: players }, () => ({ x: 0, z: 0, left: 0 }));
  }

  update({ players }: MatchState, places: readonly Place[], seconds: number): void {
    places.forEach(({ x, z, height }, index) => {
      const walker = this.walkers[index];
      if (players[index].sinkTicks > 0) walker.left = TRACKS_PER_DIP;
      const [alongX, alongZ] = [x - walker.x, z - walker.z];
      if (Math.hypot(alongX, alongZ) < STRIDE) return;
      Object.assign(walker, { x, z });
      if (walker.left === 0 || height > 0) return;
      this.print({ x, z, turn: Math.atan2(alongX, alongZ), size: walker.left / TRACKS_PER_DIP, isRight: walker.left % 2 === 0 }, seconds);
      walker.left -= 1;
    });
    this.show(seconds);
  }

  private print({ x, z, turn, size, isRight }: { x: number; z: number; turn: number; size: number; isRight: boolean }, seconds: number): void {
    const side = isRight ? APART : -APART;
    const track = this.tracks[this.next];
    const [atX, atZ] = [x + Math.cos(turn) * side, z - Math.sin(turn) * side];
    const { y, alongX, alongZ } = lieOf(this.groundAt, atX, atZ, SHAPE.length);
    track.at.set(atX, y + SHAPE.height, atZ);
    track.turn.setFromUnitVectors(UP, new Vector3(-alongX, 1, -alongZ).normalize()).multiply(new Quaternion().setFromAxisAngle(UP, turn));
    Object.assign(track, { size: 0.6 + size * 0.4, born: seconds });
    this.mesh.setColorAt(this.next, PAINTS[this.next % PAINTS.length]);
    this.mesh.instanceColor!.needsUpdate = true;
    this.mesh.count = Math.max(this.mesh.count, this.next + 1);
    this.next = (this.next + 1) % TRACKS;
  }

  private show(seconds: number): void {
    const [matrix, scale] = [new Matrix4(), new Vector3()];
    for (let index = 0; index < this.mesh.count; index++) {
      const { at, turn, size, born } = this.tracks[index];
      const freshness = size * Math.sqrt(Math.max(0, 1 - (seconds - born) / FADE_SECONDS));
      scale.set(SHAPE.width * freshness, 1, SHAPE.length * freshness);
      this.mesh.setMatrixAt(index, matrix.compose(at, turn, scale));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
