import { Color, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { Owned } from '../core/Owned';
import { VISION_FRAGMENT_HEAD } from '../core/toyMaterial';
import type { VisionUniforms } from '../core/Vision';

export const DECALS = ['dot', 'stripes', 'paw', 'eye', 'path', 'track', 'rose', 'mat'] as const;
export type DecalKind = (typeof DECALS)[number];

export interface Decal {
  kind: DecalKind;
  x: number;
  z: number;
  width: number;
  depth: number;
  turn?: number;
  color: number;
  when: 'overview' | 'race' | 'always';
}

const HEIGHT = 0.03;
const MOMENTS = { overview: 0, race: 1, always: 2 } as const;

const VERTEX = `
attribute vec3 tint;
attribute vec2 kind;
varying vec2 vSpot;
varying vec3 vTint;
varying vec3 vPlace;
flat varying vec2 vKind;
void main() {
  vSpot = uv * 2.0 - 1.0;
  vTint = tint;
  vKind = kind;
  vec4 place = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}`;

const FRAGMENT = `
${VISION_FRAGMENT_HEAD}
uniform float overview;
uniform float seconds;
varying vec2 vSpot;
varying vec3 vTint;
flat varying vec2 vKind;
float ellipse(vec2 p, vec2 size) { return length(p / size) - 1.0; }
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  vec2 p = vSpot;
  vec3 color = vTint;
  float alpha = 0.0;
  if (vKind.x < 0.5) {
    float r = length(p);
    alpha = fill(r - 0.98);
    color = mix(inkColor, vTint, fill(r - 0.66));
  } else if (vKind.x < 1.5) {
    float band = abs(fract((vPlace.x + vPlace.z) * 0.36) - 0.5) - 0.17;
    alpha = fill(band) * 0.62;
  } else if (vKind.x < 2.5) {
    float pad = ellipse(p - vec2(0.0, -0.3), vec2(0.4, 0.36));
    for (int toe = 0; toe < 4; toe++) {
      float at = (float(toe) - 1.5) * 0.36;
      pad = min(pad, ellipse(p - vec2(at, 0.34 - abs(at) * 0.45), vec2(0.15, 0.21)));
    }
    float disc = length(p) - 0.98;
    alpha = fill(disc);
    color = mix(vTint, inkColor, fill(pad));
  } else if (vKind.x < 3.5) {
    float lid = max(length(p - vec2(0.0, -0.62)) - 1.05, length(p - vec2(0.0, 0.62)) - 1.05);
    alpha = fill(length(p) - 0.99);
    color = mix(inkColor, vTint, fill(lid));
    color = mix(color, inkColor, fill(length(p) - 0.32));
    color = mix(color, vTint, fill(length(p - vec2(0.1, 0.1)) - 0.1));
  } else if (vKind.x < 4.5) {
    alpha = fill(max(abs(p.x), abs(p.y)) - 0.62) * 0.8;
  } else if (vKind.x < 5.5) {
    float arrow = abs(p.y) + abs(fract(p.x * 1.5 - seconds * 0.35) - 0.5) * 0.9 - 0.42;
    alpha = fill(arrow) * 0.55;
  } else if (vKind.x < 6.5) {
    float r = length(p);
    float turn = atan(p.y, p.x);
    float swirl = abs(fract(r * 5.0 - turn / 6.2831853) - 0.5) - 0.2;
    alpha = fill(r - 0.98) * 0.92;
    color = mix(vTint * 0.72, vTint, fill(swirl));
    color = mix(inkColor, color, fill(r - 0.92));
  } else {
    float edge = max(abs(p.x), abs(p.y));
    float step1 = abs(fract(p.y * 2.0 + abs(p.x) * 0.8 + 0.25) - 0.5) - 0.18;
    alpha = fill(edge - 0.97);
    color = mix(inkColor, mix(vTint * 0.78, vTint, fill(step1)), fill(edge - 0.87));
  }
  float moment = vKind.y < 0.5 ? overview : vKind.y < 1.5 ? 1.0 - overview : 1.0;
  float away = distance(vPlace.xz, visionCentre);
  if (away > visionRadius && vKind.y > 0.5) discard;
  gl_FragColor = vec4(throughVision(color, 0.0), alpha * moment);
  if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Decals {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly owned = new Owned();

  constructor(decals: readonly Decal[], vision: VisionUniforms) {
    const geometry = this.owned.keep(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2));
    const tints = new Float32Array(decals.length * 3);
    const kinds = new Float32Array(decals.length * 2);
    const material = this.owned.keep(
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: { overview: { value: 1 }, seconds: { value: 0 } },
      }),
    );
    Object.assign(material.uniforms, vision);
    this.mesh = this.owned.keep(new InstancedMesh(geometry, material, Math.max(1, decals.length)));
    this.mesh.count = decals.length;
    const matrix = new Matrix4();
    const color = new Color();
    decals.forEach(({ kind, x, z, width, depth, turn = 0, color: tint, when }, index) => {
      matrix.makeRotationY(turn).scale(new Vector3(width, 1, depth)).setPosition(x, HEIGHT, z);
      this.mesh.setMatrixAt(index, matrix);
      color.set(tint).toArray(tints, index * 3);
      kinds.set([DECALS.indexOf(kind), MOMENTS[when]], index * 2);
    });
    geometry.setAttribute('tint', new InstancedBufferAttribute(tints, 3));
    geometry.setAttribute('kind', new InstancedBufferAttribute(kinds, 2));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(overview: number, seconds: number): void {
    this.mesh.material.uniforms.overview.value = overview;
    this.mesh.material.uniforms.seconds.value = seconds;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
