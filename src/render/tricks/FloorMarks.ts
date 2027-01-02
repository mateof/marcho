import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { BADGE } from '../actors/Tokens';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { Lie } from '../maze/ground';

export const MARK_KINDS = ['shadow', 'flames', 'puddle', 'smell', 'trail', 'raxo', 'own', 'target', 'owner'] as const;
export type MarkKind = (typeof MARK_KINDS)[number];

export interface FloorMark {
  kind: MarkKind;
  x: number;
  z: number;
  size: number;
  lie: Lie;
  alpha?: number;
  share?: number;
  phase?: number;
  turn?: number;
  seat?: number;
  tint?: Color;
}

export const MOST_MARKS = 96;
export const MARK_HEIGHT = 0.06;
const OVER_EVERYBODY = '3.5';
const PLAIN = new Color(PALETTE.cal);
const kindIs = (kind: MarkKind, look = 'vLook'): string => `abs(${look}.x - ${MARK_KINDS.indexOf(kind)}.0) < 0.5`;

const VERTEX = `
attribute vec4 place;
attribute vec4 look;
attribute vec3 lie;
attribute vec3 tint;
varying vec2 vSpot;
flat varying vec4 vLook;
flat varying vec3 vTint;
flat varying float vAlpha;
void main() {
  vec2 corner = position.xz * 2.0;
  vSpot = corner * place.z;
  vLook = look;
  vTint = tint;
  vAlpha = place.w;
  float turn = ${kindIs('own', 'look')} ? 0.0 : look.w;
  float s = sin(turn);
  float c = cos(turn);
  vec2 turned = vec2(vSpot.x * c + vSpot.y * s, vSpot.y * c - vSpot.x * s);
  vec4 seen = viewMatrix * vec4(place.x + turned.x, ${MARK_HEIGHT} + lie.x + dot(lie.yz, turned), place.y + turned.y, 1.0);
  float pull = ${kindIs('target', 'look')} ? ${OVER_EVERYBODY} : ${kindIs('own', 'look')} ? look.y : 0.0;
  vec4 nearer = projectionMatrix * vec4(seen.xy, seen.z + pull, 1.0);
  gl_Position = projectionMatrix * seen;
  gl_Position.z = nearer.z / nearer.w * gl_Position.w;
}`;

const FRAGMENT = `
${INK_HEAD}
uniform vec3 cream;
uniform vec3 danger;
varying vec2 vSpot;
flat varying vec4 vLook;
flat varying vec3 vTint;
flat varying float vAlpha;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
${BADGE}
void main() {
  float r = length(vSpot);
  float turn = atan(vSpot.y, vSpot.x);
  float share = vLook.y;
  float phase = vLook.z;
  vec3 color = inkColor;
  float alpha = 0.0;
  if (${kindIs('shadow')}) {
    alpha = (1.0 - smoothstep(0.35, 1.0, r / share)) * 0.5;
  } else if (${kindIs('target')}) {
    float spike = abs(fract(turn * 1.90986) - 0.5) * 2.0;
    float burst = abs(r - 0.58 - spike * 0.24) * 0.66 - 0.07;
    float closing = abs(r - mix(1.35, 0.7, share)) - 0.025;
    vec2 arm = abs(vec2(vSpot.x + vSpot.y, vSpot.x - vSpot.y)) * 0.7071;
    float ahead = max(arm.x, arm.y);
    float aside = min(arm.x, arm.y);
    float arrow = max(1.08 - ahead, (ahead - 1.52) * 0.55 + aside * 0.835);
    float shape = min(burst, arrow);
    color = mix(inkColor, mix(cream, danger, fill(shape)), max(fill(shape), fill(closing)));
    alpha = max(max(fill(shape - 0.06), fill(closing - 0.03)), fill(r - 0.6) * 0.22);
  } else if (${kindIs('flames')}) {
    float dash = abs(fract(turn * 1.90986 + phase) - 0.5) - 0.3;
    float line = max(abs(r - 0.92) - 0.055, dash * 0.5);
    float edge = max(abs(r - 0.92) - 0.11, (dash - 0.09) * 0.5);
    color = mix(inkColor, vTint, fill(line));
    alpha = max(fill(edge), fill(r - 0.92) * 0.1);
  } else if (${kindIs('puddle')}) {
    float pool = r - 0.72 * share * (1.0 + 0.1 * sin(turn * 3.0) + 0.06 * sin(turn * 5.0 + 1.0));
    float first = abs(r - 0.5 * share * fract(phase)) - 0.022;
    float second = abs(r - 0.5 * share * fract(phase + 0.5)) - 0.022;
    vec3 water = mix(vec3(0.22, 0.52, 0.74), vec3(0.8, 0.95, 1.0), max(fill(first), fill(second)) * step(pool, -0.08));
    color = mix(inkColor, water, fill(pool));
    alpha = fill(pool - 0.07) * mix(1.0, 0.8, fill(pool));
  } else if (${kindIs('smell')}) {
    float nearest = 1.0;
    float strength = 0.0;
    for (int wave = 0; wave < 3; wave++) {
      float grown = fract(phase + float(wave) / 3.0);
      float line = abs(r - (0.7 + grown * 1.5) - sin(turn * 8.0) * 0.07) - 0.07;
      float weight = sin(grown * 3.14159);
      if (fill(line - 0.04) * weight > strength) { strength = fill(line - 0.04) * weight; nearest = line; }
    }
    color = mix(inkColor, vTint, fill(nearest));
    alpha = strength;
  } else if (${kindIs('trail')}) {
    float along = -vSpot.y / 1.7;
    float wave = sin(along * 9.0 + phase) * 0.2 * share;
    float line = max(abs(abs(vSpot.x - wave) - 0.17) - 0.055 * (1.0 - along), max(0.2 - along, along - 1.0));
    color = mix(inkColor, vTint, fill(line));
    alpha = fill(line - 0.045) * (1.0 - smoothstep(0.5, 1.0, along));
  } else if (${kindIs('raxo')}) {
    float along = clamp((vSpot.y + 1.5) / 3.0, 0.0, 1.0);
    float wave = sin(vSpot.y * 5.0 + phase) * 0.2 * (1.0 - along * 0.5);
    float body = max(abs(vSpot.x - wave) - mix(0.26, 0.08, along), max(vSpot.y - mix(-1.5, 1.5, share), -1.5 - vSpot.y));
    color = mix(cream, inkColor, fill(body));
    alpha = fill(body - 0.05) * 0.8;
  } else if (${kindIs('own')}) {
    float ring = abs(badge(vec2(vSpot.x, -vSpot.y) / phase, vLook.w)) - 0.095;
    color = mix(inkColor, vTint, fill(ring));
    alpha = fill(ring - 0.075);
  } else {
    float edge = badge(vec2(vSpot.x, -vSpot.y) * 1.45, share);
    float ring = abs(edge) - 0.11;
    color = mix(inkColor, vTint, fill(ring));
    alpha = fill(ring - 0.09);
  }
  alpha *= vAlpha;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class FloorMarks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly attributes: Record<'place' | 'look' | 'lie' | 'tint', InstancedBufferAttribute>;
  private count = 0;

  constructor() {
    const each = (size: number): InstancedBufferAttribute => new InstancedBufferAttribute(new Float32Array(MOST_MARKS * size), size);
    this.attributes = { place: each(4), look: each(4), lie: each(3), tint: each(3) };
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    for (const [name, attribute] of Object.entries(this.attributes)) geometry.setAttribute(name, attribute);
    geometry.instanceCount = 0;
    const uniforms = { ...inkUniform(), cream: { value: new Color(PALETTE.cal) }, danger: { value: new Color(PALETTE.danger) } };
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, uniforms }));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    this.mesh.visible = false;
  }

  clear(): void {
    this.count = 0;
  }

  add({ kind, x, z, size, lie, alpha = 1, share = 1, phase = 0, turn = 0, seat = 0, tint = PLAIN }: FloorMark): void {
    if (this.count >= MOST_MARKS) return;
    const { place, look, lie: lies, tint: tints } = this.attributes;
    place.setXYZW(this.count, x, z, size, alpha);
    look.setXYZW(this.count, MARK_KINDS.indexOf(kind), share, phase, kind === 'own' ? seat : turn);
    lies.setXYZ(this.count, lie.y, lie.alongX, lie.alongZ);
    tints.setXYZ(this.count, tint.r, tint.g, tint.b);
    this.count += 1;
  }

  show(): void {
    this.mesh.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const attribute of Object.values(this.attributes)) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
