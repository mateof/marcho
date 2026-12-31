import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import type { MatchState } from '../../sim/types';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { Lie } from '../maze/ground';

export const OVER_THE_INK = 14;
const EDGE = 0.12;

export interface Outline {
  x: number;
  z: number;
  width: number;
  depth: number;
  lie: Lie;
}

export function isInked({ players, tricks }: MatchState, index: number): boolean {
  return players[index].effects.inked > 0 || (tricks?.threats ?? []).some(({ trick, victim }) => trick === 'tinta' && victim === index);
}

const VERTEX = `
attribute vec4 place;
attribute vec3 lie;
varying vec2 vSpot;
flat varying vec2 vHalf;
void main() {
  vHalf = place.zw;
  vSpot = position.xz * 2.0 * (vHalf + ${EDGE.toFixed(2)});
  gl_Position = projectionMatrix * viewMatrix * vec4(place.x + vSpot.x, 0.05 + lie.x + dot(lie.yz, vSpot), place.y + vSpot.y, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
uniform vec3 cream;
varying vec2 vSpot;
flat varying vec2 vHalf;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  vec2 corner = abs(vSpot) - vHalf + 0.4;
  float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.4;
  float line = abs(edge + 0.06) - 0.07;
  float alpha = fill(line - 0.05);
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(mix(inkColor, cream, fill(line)), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class InkedOutlines {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly places: InstancedBufferAttribute;
  private readonly lies: InstancedBufferAttribute;

  constructor(most: number) {
    const room = Math.max(1, most);
    this.places = new InstancedBufferAttribute(new Float32Array(room * 4), 4);
    this.lies = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
    const plane = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('lie', this.lies);
    geometry.instanceCount = 0;
    const uniforms = { ...inkUniform(), cream: { value: new Color(PALETTE.cal) } };
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, uniforms }));
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = OVER_THE_INK;
    this.mesh.visible = false;
  }

  update(outlines: readonly Outline[]): void {
    outlines.forEach(({ x, z, width, depth, lie }, index) => {
      this.places.setXYZW(index, x, z, width / 2, depth / 2);
      this.lies.setXYZ(index, lie.y, lie.alongX, lie.alongZ);
    });
    this.mesh.geometry.instanceCount = outlines.length;
    this.mesh.visible = outlines.length > 0;
    this.places.needsUpdate = true;
    this.lies.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
