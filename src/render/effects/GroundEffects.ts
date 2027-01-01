import { Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { centreX, centreZ } from '../../sim/space';
import type { Level, MatchState } from '../../sim/types';
import type { Place } from '../actors/Players';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { type GroundAt, groundOf, isHilly } from '../maze/ground';
import { type KindLook, lookInMap } from '../roles';

const TRUCES = 3;
const TRUCE_SQUARES = 44;

const VERTEX = `
varying vec2 vSpot;
void main() {
  vSpot = (uv * 2.0 - 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
uniform float seconds;
uniform float size;
uniform float share;
uniform float look;
varying vec2 vSpot;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  float r = length(vSpot) * size;
  float turn = atan(vSpot.y, vSpot.x);
  vec3 color = vec3(1.0);
  float alpha = 0.0;
  if (look < 0.5) {
    float reach = size * 0.96 * share;
    float flags = abs(fract((turn / 6.2831853) * 24.0 + seconds * 0.12) - 0.5) * 2.0;
    float bunting = max(r - reach, reach - 0.72 * (1.0 - flags) - r);
    float cord = abs(r - reach) - 0.07;
    float index = mod(floor((turn / 6.2831853) * 24.0 + seconds * 0.12), 3.0);
    color = index < 0.5 ? vec3(0.95, 0.2, 0.06) : index < 1.5 ? vec3(0.03, 0.5, 0.36) : vec3(0.32, 0.12, 0.62);
    color = mix(color, inkColor, fill(cord));
    float wash = fill(r - reach) * 0.13;
    alpha = max(max(fill(bunting) * 0.9, fill(cord)), wash);
    if (fill(bunting) < 0.1 && fill(cord) < 0.1) color = vec3(0.12, 0.6, 0.42);
  } else {
    float wave = abs(fract(r * 1.5 - seconds * 1.1) - 0.5) - 0.13;
    alpha = fill(wave) * (1.0 - smoothstep(size * 0.55, size, r)) * share;
    color = mix(inkColor, vec3(0.9, 0.97, 0.94), 0.75);
  }
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function truceShare(ticksLeft: number): number {
  return Math.max(0, Math.min(1, ticksLeft / 24));
}

type Grip = NonNullable<KindLook['grip']>;
type Ring = Mesh<PlaneGeometry, ShaderMaterial>;

export class GroundEffects {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly truces: Ring[];
  private readonly mires: Ring[];
  private readonly ropes: Mesh[];
  private readonly groundAt: GroundAt;
  private readonly isHilly: boolean;

  constructor(
    private readonly level: Level,
    players: number,
    rope: Mesh['material'],
    private readonly grips: Record<Grip, Mesh['geometry']>,
  ) {
    this.groundAt = groundOf(level);
    this.isHilly = isHilly(level);
    const plane = this.owned.keep(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2));
    const ring = (look: number, shape = plane): Ring => {
      const material = this.owned.keep(
        new ShaderMaterial({
          vertexShader: VERTEX,
          fragmentShader: FRAGMENT,
          transparent: true,
          depthWrite: false,
          uniforms: { seconds: { value: 0 }, size: { value: 1 }, share: { value: 0 }, look: { value: look } },
        }),
      );
      Object.assign(material.uniforms, inkUniform());
      const mesh = new Mesh(shape, material);
      mesh.visible = false;
      mesh.renderOrder = 2;
      this.group.add(mesh);
      return mesh;
    };
    this.truces = Array.from({ length: TRUCES }, () => ring(0, this.isHilly ? this.owned.keep(new PlaneGeometry(2, 2, TRUCE_SQUARES, TRUCE_SQUARES).rotateX(-Math.PI / 2)) : plane));
    this.mires = Array.from({ length: players }, () => ring(1));
    for (const grip of Object.values(grips)) this.owned.keep(grip);
    this.ropes = Array.from({ length: players }, () => {
      const mesh = new Mesh(grips.arm, rope);
      mesh.visible = false;
      this.group.add(mesh);
      return mesh;
    });
  }

  update(state: MatchState, places: readonly Place[], seconds: number): void {
    const truces = state.truces;
    this.truces.forEach((mesh, index) => {
      const truce = truces[index];
      mesh.visible = truce !== undefined && truce.endsAt > state.tick;
      if (mesh.visible && this.isHilly) this.drape(mesh, truce);
      if (mesh.visible) this.lay(mesh, truce.x, truce.z, truce.radius, truceShare(truce.endsAt - state.tick), seconds, 0.045);
    });
    places.forEach(({ x, z, height }, index) => {
      const { sinkTicks, heldBy } = state.players[index];
      const mire = this.mires[index];
      mire.visible = sinkTicks > 0 && height === 0;
      if (mire.visible) this.lay(mire, x, z, 1.35, Math.min(1, sinkTicks / 12), seconds, 0.06);
      const rope = this.ropes[index];
      const holder = heldBy === null ? undefined : this.level.hazards[heldBy];
      const grip = holder && lookInMap(holder, this.level.map)?.grip;
      rope.visible = grip !== undefined;
      if (!holder || !grip) return;
      rope.geometry = this.grips[grip];
      const [fromX, fromZ] = [centreX(this.level.size, holder.cell), centreZ(this.level.size, holder.cell)];
      const away = Math.max(0.4, Math.hypot(x - fromX, z - fromZ));
      rope.position.set((x + fromX) / 2, this.groundAt(fromX, fromZ) + 0.95 + Math.sin(seconds * 9) * 0.05, (z + fromZ) / 2);
      rope.rotation.y = Math.atan2(x - fromX, z - fromZ);
      rope.scale.set(1, 1, away);
    });
  }

  private drape(mesh: Ring, { x, z, radius }: { x: number; z: number; radius: number }): void {
    if (mesh.position.x === x && mesh.position.z === z && mesh.scale.x === radius) return;
    const place = mesh.geometry.getAttribute('position');
    const middle = this.groundAt(x, z);
    for (let corner = 0; corner < place.count; corner++) place.setY(corner, this.groundAt(x + place.getX(corner) * radius, z + place.getZ(corner) * radius) - middle);
    place.needsUpdate = true;
  }

  private lay(mesh: Ring, x: number, z: number, size: number, share: number, seconds: number, height: number): void {
    mesh.position.set(x, this.groundAt(x, z) + height, z);
    mesh.scale.set(size, 1, size);
    const { uniforms } = mesh.material;
    uniforms.size.value = size;
    uniforms.share.value = share;
    uniforms.seconds.value = seconds;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
