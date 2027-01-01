import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { MAZE } from '../../sim/tuning';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { type GroundAt, SLOPE_FROM } from './ground';

export const DECALS = ['dot', 'stripes', 'paw', 'eye', 'path', 'track', 'rose', 'mat', 'suitcase', 'shield', 'plantPot'] as const;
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
const JUST_INSIDE = 0.9998;
const KINKS = [-MAZE.cell / 2, -SLOPE_FROM, SLOPE_FROM, MAZE.cell / 2];
const CORNERS = [[0, 0], [0, 1], [1, 0], [0, 1], [1, 1], [1, 0]] as const;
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
  vec4 place = modelMatrix * vec4(position, 1.0);
  vPlace = place.xyz;
  gl_Position = projectionMatrix * viewMatrix * place;
}`;

const FRAGMENT = `
${INK_HEAD}
varying vec3 vPlace;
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
  } else if (vKind.x < 7.5) {
    float edge = max(abs(p.x), abs(p.y));
    float step1 = abs(fract(p.y * 2.0 + abs(p.x) * 0.8 + 0.25) - 0.5) - 0.18;
    alpha = fill(edge - 0.97);
    color = mix(inkColor, mix(vTint * 0.78, vTint, fill(step1)), fill(edge - 0.87));
  } else if (vKind.x < 8.5) {
    vec2 beyond = abs(p - vec2(0.0, -0.22)) - vec2(0.6, 0.32);
    float body = length(max(beyond, 0.0)) - 0.08;
    float handle = max(abs(length(p - vec2(0.0, 0.18)) - 0.36) - 0.08, 0.1 - p.y);
    float seam = max(abs(p.y + 0.06) - 0.035, body);
    alpha = fill(length(p) - 0.98);
    color = mix(vTint, inkColor, fill(min(handle, body)));
    color = mix(color, vTint, fill(seam));
  } else if (vKind.x < 9.5) {
    vec2 q = vec2(abs(p.x), p.y + 0.06);
    float body = max(max(q.y - 0.62, q.x - 0.54), length(q - vec2(-0.36, 0.2)) - 0.92);
    float r = length(q - vec2(0.0, 0.1));
    float ring = abs(r - 0.28) - 0.045;
    alpha = fill(length(p) - 0.98);
    color = mix(vTint, inkColor, fill(body));
    color = mix(color, vTint, fill(min(ring, r - 0.11)));
  } else {
    float pot = max(abs(p.y + 0.42) - 0.26, abs(p.x) - 0.36 - p.y * 0.25);
    float lip = max(abs(p.y + 0.14) - 0.08, abs(p.x) - 0.42);
    float leaves = ellipse(p - vec2(0.0, 0.36), vec2(0.17, 0.42));
    for (int side = 0; side < 2; side++) {
      vec2 q = p - vec2(float(side) * 0.72 - 0.36, 0.24);
      float lean = float(side) * 1.5 - 0.75;
      leaves = min(leaves, ellipse(vec2(q.x * cos(lean) - q.y * sin(lean), q.x * sin(lean) + q.y * cos(lean)), vec2(0.15, 0.36)));
    }
    float gap = max(abs(p.y + 0.24) - 0.03, pot);
    alpha = fill(length(p) - 0.98);
    color = mix(vTint, inkColor, fill(min(min(pot, lip), leaves)));
    color = mix(color, vTint, fill(gap));
  }
  float moment = vKind.y < 0.5 ? overview : vKind.y < 1.5 ? 1.0 - overview : 1.0;
  gl_FragColor = vec4(color, alpha * moment);
  if (gl_FragColor.a < 0.01) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const cutsOf = (length: number): number[] => [-length / 2, ...KINKS.filter((kink) => Math.abs(kink) < length / 2), length / 2];

export class Decals {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();

  constructor(decals: readonly Decal[], groundAt: GroundAt = () => 0) {
    const geometry = this.owned.keep(new BufferGeometry());
    const positions: number[] = [];
    const spots: number[] = [];
    const tints: number[] = [];
    const kinds: number[] = [];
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
    Object.assign(material.uniforms, inkUniform());
    this.mesh = new Mesh(geometry, material);
    const color = new Color();
    decals.forEach(({ kind, x, z, width, depth, turn = 0, color: tint, when }) => {
      const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
      const [columns, rows] = [cutsOf(width), cutsOf(depth)];
      color.set(tint);
      for (let column = 1; column < columns.length; column++) {
        for (let row = 1; row < rows.length; row++) {
          const placeAt = (across: number, along: number): readonly [number, number] => [x + across * cos + along * sin, z - across * sin + along * cos];
          const [middleX, middleZ] = placeAt((columns[column - 1] + columns[column]) / 2, (rows[row - 1] + rows[row]) / 2);
          for (const [right, down] of CORNERS) {
            const [across, along] = [columns[column - 1 + right], rows[row - 1 + down]];
            const [atX, atZ] = placeAt(across, along);
            const ground = groundAt(middleX + (atX - middleX) * JUST_INSIDE, middleZ + (atZ - middleZ) * JUST_INSIDE);
            positions.push(atX, ground + HEIGHT, atZ);
            spots.push(across / width + 0.5, 0.5 - along / depth);
            tints.push(color.r, color.g, color.b);
            kinds.push(DECALS.indexOf(kind), MOMENTS[when]);
          }
        }
      }
    });
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new Float32BufferAttribute(spots, 2));
    geometry.setAttribute('tint', new Float32BufferAttribute(tints, 3));
    geometry.setAttribute('kind', new Float32BufferAttribute(kinds, 2));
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
