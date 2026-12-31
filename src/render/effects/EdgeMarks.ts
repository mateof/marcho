import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';

export interface EdgeMark {
  x: number;
  z: number;
  kind: 'exit' | 'chaser' | 'mover';
}

export interface EdgeSpot {
  x: number;
  z: number;
  turnX: number;
  turnZ: number;
}

const MOST = 8;
const INSET = 0.75;
const KINDS = { exit: 0, chaser: 1, mover: 2 } as const;
const COLOURS = { exit: PALETTE.maize, chaser: PALETTE.danger, mover: PALETTE.lilac } as const;

export function edgeSpot(centre: { x: number; z: number }, radius: number, target: { x: number; z: number }): EdgeSpot | null {
  const [awayX, awayZ] = [target.x - centre.x, target.z - centre.z];
  const away = Math.hypot(awayX, awayZ);
  if (away <= radius) return null;
  const [turnX, turnZ] = [awayX / away, awayZ / away];
  const reach = radius - INSET;
  return { x: centre.x + turnX * reach, z: centre.z + turnZ * reach, turnX, turnZ };
}

const VERTEX = `
attribute vec4 place;
attribute vec3 tint;
attribute float kind;
varying vec2 vSpot;
varying vec3 vTint;
flat varying float vKind;
void main() {
  vSpot = position.xy * 2.6;
  vTint = tint;
  vKind = kind;
  vec2 way = place.zw;
  vec2 across = vec2(-way.y, way.x);
  vec2 at = place.xy + across * vSpot.x * 0.85 + way * vSpot.y * 0.85;
  gl_Position = projectionMatrix * viewMatrix * vec4(at.x, 1.9, at.y, 1.0);
}`;

const FRAGMENT = `
uniform vec3 ink;
varying vec2 vSpot;
varying vec3 vTint;
flat varying float vKind;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
float arrow(vec2 p) { return max(abs(p.x) * 0.86 + p.y * 0.5 - 0.62, -p.y - 0.28); }
void main() {
  float body = min(length(vSpot) - 0.72, arrow(vSpot - vec2(0.0, 0.62)));
  float alpha = fill(body - 0.14);
  if (alpha < 0.01) discard;
  vec3 color = mix(ink, vTint, fill(body));
  float sign = vKind < 0.5
    ? max(abs(vSpot.x) - 0.3, abs(vSpot.y) - 0.38)
    : vKind < 1.5
      ? min(max(abs(vSpot.x) - 0.13 - vSpot.y * 0.08, abs(vSpot.y - 0.14) - 0.32), length(vSpot + vec2(0.0, 0.4)) - 0.14)
      : min(length(vSpot - vec2(0.0, 0.06)) - 0.34, max(abs(vSpot.x) - 0.42, abs(vSpot.y + 0.28) - 0.1));
  color = mix(color, ink, fill(sign));
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class EdgeMarks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly places = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly tints = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly kinds = new InstancedBufferAttribute(new Float32Array(MOST), 1);

  constructor() {
    const plane = new PlaneGeometry(1, 1);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('tint', this.tints);
    geometry.setAttribute('kind', this.kinds);
    geometry.instanceCount = 0;
    const material = this.owned.keep(
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: false, uniforms: { ink: { value: new Color(PALETTE.ink) } } }),
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
  }

  update(centre: { x: number; z: number }, radius: number, marks: readonly EdgeMark[]): void {
    let count = 0;
    for (const mark of marks) {
      const spot = edgeSpot(centre, radius, mark);
      if (!spot || count === MOST) continue;
      this.places.setXYZW(count, spot.x, spot.z, spot.turnX, spot.turnZ);
      const { r, g, b } = new Color(COLOURS[mark.kind]);
      this.tints.setXYZ(count, r, g, b);
      this.kinds.setX(count, KINDS[mark.kind]);
      count += 1;
    }
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    for (const attribute of [this.places, this.tints, this.kinds]) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
