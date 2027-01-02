import { Color, Euler, IcosahedronGeometry, InstancedMesh, type Material, Matrix4, Quaternion, Vector3 } from 'three';
import { ShapeBuilder } from '../core/ShapeBuilder';
import { PLAYER_COLOURS } from '../core/palette';

const MOST = 220;
const GRAVITY = 9;

interface Speck {
  life: number;
  lasts: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  spin: number;
  weight: number;
  isFlat: boolean;
  floor: number;
  color: Color;
}

export interface Burst {
  x: number;
  y: number;
  z: number;
  count: number;
  speed: number;
  rise: number;
  size: number;
  lasts: number;
  weight: number;
  colours: readonly number[];
  isFlat?: boolean;
  floor?: number;
}

export const DUST: Omit<Burst, 'x' | 'y' | 'z'> = { count: 6, speed: 1.3, rise: 0.9, size: 0.17, lasts: 0.4, weight: 0.1, colours: [0xf0d3a4, 0xd9b98c] };
export const KNOCK: Omit<Burst, 'x' | 'y' | 'z'> = { count: 10, speed: 3.2, rise: 3.4, size: 0.17, lasts: 0.7, weight: 1, colours: [0xffd34d, 0xff6b3d, 0xfff6e3] };
export const WOOL: Omit<Burst, 'x' | 'y' | 'z'> = { count: 26, speed: 3.6, rise: 5, size: 0.24, lasts: 1.3, weight: 1, colours: PLAYER_COLOURS };
export const LEAVES: Omit<Burst, 'x' | 'y' | 'z'> = { count: 26, speed: 3, rise: 4.6, size: 0.24, lasts: 1.3, weight: 0.5, colours: [0x4f9440, 0x93c65c, 0xb4dc5a], isFlat: true };
export const CONFETTI: Omit<Burst, 'x' | 'y' | 'z'> = { count: 70, speed: 3.4, rise: 8.5, size: 0.17, lasts: 2.6, weight: 0.42, colours: [...PLAYER_COLOURS, 0xfff6e3], isFlat: true };
export const SPLASH: Omit<Burst, 'x' | 'y' | 'z'> = { count: 8, speed: 1.6, rise: 2.4, size: 0.13, lasts: 0.5, weight: 1, colours: [0xeafcff, 0x8fd4e6] };

export const CREAM: Omit<Burst, 'x' | 'y' | 'z'> = { count: 9, speed: 2, rise: 2.6, size: 0.15, lasts: 0.55, weight: 1, colours: [0xfff6e3, 0xffffff] };
export const STEAM: Omit<Burst, 'x' | 'y' | 'z'> = { count: 2, speed: 0.35, rise: 1.3, size: 0.2, lasts: 0.8, weight: 0, colours: [0xfffaf0, 0xe9e2f2] };

export class Particles {
  readonly mesh: InstancedMesh;
  share = 1;
  private readonly specks: (Speck | null)[] = Array.from({ length: MOST }, () => null);
  private next = 0;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly tilt = new Euler();
  private readonly at = new Vector3();
  private readonly scale = new Vector3();

  constructor(material: Material) {
    this.mesh = new InstancedMesh(new ShapeBuilder().add(new IcosahedronGeometry(1, 1), 0xffffff, { glow: 0.12 }).build(), material, MOST);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.setColorAt(0, new Color(0xffffff));
    this.mesh.visible = false;
  }

  burst({ x, y, z, count, speed, rise, size, lasts, weight, colours, isFlat = false, floor = 0 }: Burst): void {
    for (let made = 0; made < Math.ceil(count * this.share); made++) {
      const turn = Math.random() * Math.PI * 2;
      const push = speed * (0.4 + Math.random() * 0.6);
      this.specks[this.next] = {
        life: 0,
        lasts: lasts * (0.7 + Math.random() * 0.5),
        x,
        y,
        z,
        vx: Math.cos(turn) * push,
        vy: rise * (0.6 + Math.random() * 0.5),
        vz: Math.sin(turn) * push,
        size: size * (0.7 + Math.random() * 0.6),
        spin: (Math.random() - 0.5) * 12,
        weight,
        isFlat,
        floor,
        color: new Color(colours[made % colours.length]),
      };
      this.next = (this.next + 1) % MOST;
    }
  }

  update(delta: number): void {
    let alive = 0;
    this.specks.forEach((speck, index) => {
      if (!speck) return;
      speck.life += delta;
      const share = speck.life / speck.lasts;
      if (share >= 1) {
        this.specks[index] = null;
        return;
      }
      speck.vy -= GRAVITY * speck.weight * delta;
      if (speck.isFlat) speck.vy = Math.max(speck.vy, -1.8);
      speck.x += speck.vx * delta;
      speck.y = Math.max(speck.floor + 0.06, speck.y + speck.vy * delta);
      speck.z += speck.vz * delta;
      const size = speck.size * Math.min(1, share * 8) * Math.min(1, (1 - share) * 2.4);
      this.turn.setFromEuler(this.tilt.set(speck.life * speck.spin, speck.life * speck.spin * 0.7, 0));
      this.mesh.setColorAt(alive, speck.color);
      this.mesh.setMatrixAt(alive, this.matrix.compose(this.at.set(speck.x, speck.y, speck.z), this.turn, this.scale.set(size, speck.isFlat ? size * 0.2 : size, size)));
      alive += 1;
    });
    this.mesh.count = alive;
    this.mesh.visible = alive > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
