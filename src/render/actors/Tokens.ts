import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { PLAYER_COLOURS } from '../core/palette';

const VERTEX = `
attribute vec4 place;
attribute vec3 tint;
attribute vec3 look;
attribute vec2 slope;
varying vec2 vSpot;
varying vec3 vTint;
flat varying vec2 vLook;
varying float vHeight;
void main() {
  vSpot = position.xy * 2.6;
  vTint = tint;
  vLook = look.xy;
  vHeight = place.w;
  vec3 spot = vec3(place.x + vSpot.x * place.z, 0.055 + look.z + dot(vSpot * place.z, vec2(slope.x, -slope.y)), place.y - vSpot.y * place.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
varying vec2 vSpot;
varying vec3 vTint;
flat varying vec2 vLook;
varying float vHeight;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
float badge(vec2 p) {
  if (vLook.x < 0.5) {
    p.y += 0.16;
    p.x = abs(p.x) - 0.78;
    p.y += 0.45;
    if (p.x + 1.732 * p.y > 0.0) p = vec2(p.x - 1.732 * p.y, -1.732 * p.x - p.y) / 2.0;
    p.x -= clamp(p.x, -1.56, 0.0);
    return -length(p) * sign(p.y) - 0.2;
  }
  if (vLook.x < 1.5) return length(p) - 0.9;
  if (vLook.x < 2.5) { vec2 q = abs(p) - 0.62; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.16; }
  vec2 q = abs(vec2(p.x + p.y, p.x - p.y)) * 0.7071 - 0.6;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
}
void main() {
  float edge = badge(vSpot);
  float ring = abs(edge) - 0.095;
  float ink = fill(ring - 0.075);
  float shade = (1.0 - smoothstep(0.2, 0.62 - vHeight * 0.12, length(vSpot * vec2(1.0, 1.15)))) * 0.62;
  float guard = fill(abs(edge - 0.22) - 0.03) * vLook.y * step(0.5, fract(atan(vSpot.y, vSpot.x) * 1.9099));
  vec3 color = mix(inkColor, vTint, max(fill(ring), guard));
  float alpha = max(max(ink, guard), shade * (1.0 - ink));
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export interface Footing {
  lift: number;
  slopeX: number;
  slopeZ: number;
}

export const LEVEL_GROUND: Footing = { lift: 0, slopeX: 0, slopeZ: 0 };
const SHRUNK_WHEN_LIFTED = 0.4;

export interface Token {
  x: number;
  z: number;
  height: number;
  footing: Footing;
  isShielded: boolean;
  isVisible: boolean;
}

export class Tokens {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly places: InstancedBufferAttribute;
  private readonly looks: InstancedBufferAttribute;
  private readonly slopes: InstancedBufferAttribute;

  constructor(players: number) {
    const plane = new PlaneGeometry(1, 1);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.instanceCount = players;
    this.places = new InstancedBufferAttribute(new Float32Array(players * 4), 4);
    this.looks = new InstancedBufferAttribute(new Float32Array(players * 3), 3);
    this.slopes = new InstancedBufferAttribute(new Float32Array(players * 2), 2);
    const tints = new Float32Array(players * 3);
    for (let player = 0; player < players; player++) new Color(PLAYER_COLOURS[player % 4]).toArray(tints, (players - 1 - player) * 3);
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('look', this.looks);
    geometry.setAttribute('slope', this.slopes);
    geometry.setAttribute('tint', new InstancedBufferAttribute(tints, 3));
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false }));
    Object.assign(material.uniforms, inkUniform());
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
  }

  update(tokens: readonly Token[], size: number): void {
    tokens.forEach(({ x, z, height, footing: { lift, slopeX, slopeZ }, isShielded, isVisible }, player) => {
      const index = tokens.length - 1 - player;
      this.places.setXYZW(index, x, z, isVisible ? size * (1 - SHRUNK_WHEN_LIFTED * Math.min(1, lift)) : 0, height);
      this.looks.setXYZ(index, player % 4, isShielded ? 1 : 0, lift);
      this.slopes.setXY(index, slopeX, slopeZ);
    });
    this.places.needsUpdate = true;
    this.looks.needsUpdate = true;
    this.slopes.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
