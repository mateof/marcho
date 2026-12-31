import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { GULLS, PLAYER } from '../../sim/tuning';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { Lie } from '../maze/ground';

export const RING = GULLS.radius + PLAYER.radius;
const REACH = 1.9;
const HEIGHT = 0.055;

export interface FallMark {
  x: number;
  z: number;
  kind: 'shadow' | 'puddle';
  settled: number;
  filled: number;
  alpha: number;
  sway: number;
  lie: Lie;
}

const VERTEX = `
attribute vec4 place;
attribute vec4 look;
attribute vec3 lie;
varying vec2 vSpot;
flat varying vec4 vLook;
flat varying float vAlpha;
void main() {
  vSpot = position.xz * ${(REACH * 2).toFixed(2)};
  vLook = look;
  vAlpha = place.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(place.x + vSpot.x, ${HEIGHT} + lie.x + dot(lie.yz, vSpot), place.y + vSpot.y, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
uniform vec3 cream;
varying vec2 vSpot;
flat varying vec4 vLook;
flat varying float vAlpha;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
float wings(vec2 p) {
  p.x *= 1.0 + vLook.w * 0.12;
  float along = abs(p.x) / 1.55;
  float middle = -0.42 * sin(min(along, 1.0) * 3.0) + 0.16;
  float wing = max((abs(p.y - middle) - 0.27 * sqrt(max(0.0, 1.0 - along))) * 0.75, abs(p.x) - 1.55);
  float body = (length(p / vec2(0.27, 0.58)) - 1.0) * 0.27;
  float tail = max(abs(p.x) - (0.02 + max(0.0, -p.y - 0.4) * 0.6), max(-p.y - 0.85, p.y));
  return min(min(wing, body), tail);
}
void main() {
  float r = length(vSpot);
  vec3 color = inkColor;
  float alpha = 0.0;
  if (vLook.x < 0.5) {
    float settled = vLook.y;
    float size = mix(1.0, 0.5, settled);
    vec2 flipped = vec2(vSpot.x, -vSpot.y);
    float bird = wings(flipped / size) * size;
    float ring = abs(r - mix(1.5, ${RING.toFixed(3)}, settled)) - 0.09;
    float hasRing = smoothstep(0.35, 0.8, settled);
    float inner = r - ${RING.toFixed(3)} * vLook.z;
    float ink = max(fill(bird) * 0.86, max(fill(ring) * hasRing, fill(inner) * 0.6 * step(0.001, vLook.z)));
    float edge = max(fill(bird - 0.075), fill(ring - 0.07) * hasRing);
    alpha = max(ink, edge);
    color = mix(cream, inkColor, clamp(ink * 1.2 / max(alpha, 0.001), 0.0, 1.0));
  } else {
    float turn = atan(vSpot.y, vSpot.x);
    float puddle = r - 0.62 * (1.0 + 0.2 * sin(turn * 3.0 + 0.6) + 0.12 * sin(turn * 7.0));
    puddle = min(puddle, length(vSpot - vec2(0.95, 0.3)) - 0.13);
    puddle = min(puddle, length(vSpot - vec2(-0.7, 0.72)) - 0.16);
    puddle = min(puddle, length(vSpot - vec2(-0.45, -0.95)) - 0.11);
    color = mix(inkColor, cream, fill(puddle));
    color = mix(color, vec3(1.0), fill(length((vSpot - vec2(-0.12, -0.16)) / vec2(1.4, 1.0)) - 0.13));
    alpha = fill(puddle - 0.09);
  }
  alpha *= vAlpha;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class FallMarks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly places: InstancedBufferAttribute;
  private readonly lies: InstancedBufferAttribute;
  private readonly looks: InstancedBufferAttribute;

  constructor(most: number) {
    this.places = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.looks = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.lies = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('look', this.looks);
    geometry.setAttribute('lie', this.lies);
    geometry.instanceCount = 0;
    const uniforms = { ...inkUniform(), cream: { value: new Color(PALETTE.cal) } };
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, uniforms }));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  update(marks: readonly FallMark[]): void {
    marks.forEach(({ x, z, kind, settled, filled, alpha, sway, lie }, index) => {
      this.places.setXYZW(index, x, z, alpha, 0);
      this.lies.setXYZ(index, lie.y, lie.alongX, lie.alongZ);
      this.looks.setXYZW(index, kind === 'shadow' ? 0 : 1, settled, filled, sway);
    });
    this.mesh.geometry.instanceCount = marks.length;
    this.mesh.visible = marks.length > 0;
    this.places.needsUpdate = true;
    this.lies.needsUpdate = true;
    this.looks.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
