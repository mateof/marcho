import { InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { mechanicOf } from '../../sim/hazards';
import type { HazardPose } from '../../sim/hazards';
import { centreX, centreZ } from '../../sim/space';
import { MAZE } from '../../sim/tuning';
import type { Hazard } from '../../sim/types';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { type GroundAt, SLOPE_FROM } from '../maze/ground';

const HEIGHT = 0.025;
export const DEPTH = MAZE.corridor - 0.12;
const LONGEST = 9.4;
const RISE_TICKS = 9;
const LEVEL_REACH = MAZE.cell + SLOPE_FROM;
const LIFTED_REACH = MAZE.cell * 1.499;

const VERTEX = `
attribute vec2 size;
attribute vec3 threat;
attribute vec2 lift;
varying vec2 vSpot;
flat varying vec2 vSize;
flat varying vec3 vThreat;
void main() {
  float along = sign(position.x) * (abs(position.x) > 0.4 ? size.x * 0.5 : min(size.x * 0.5, ${LEVEL_REACH.toFixed(2)}));
  float past = max(0.0, abs(along) - ${LEVEL_REACH.toFixed(2)}) / ${(LIFTED_REACH - LEVEL_REACH).toFixed(4)};
  vSpot = vec2(along, (uv.y * 2.0 - 1.0) * size.y * 0.5);
  vSize = size * 0.5;
  vThreat = threat;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(along / size.x, past * (along < 0.0 ? lift.x : lift.y), position.z, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
varying vec2 vSpot;
flat varying vec2 vSize;
flat varying vec3 vThreat;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  if (vThreat.y < 0.0) discard;
  vec2 corner = abs(vSpot) - vSize + 0.28;
  float edge = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.28;
  float border = fill(abs(edge + 0.07) - 0.055);
  float dashes = step(0.42, fract((vSpot.x + vSpot.y) * 1.25));
  float inside = fill(edge + 0.16);
  float grown = fill(abs(vSpot.y) - vSize.y * vThreat.x);
  float stripes = fill(abs(fract((vThreat.z == 0.0 ? vSpot.x + vSpot.y : vSpot.x * vThreat.z + abs(vSpot.y)) * 1.1) - 0.5) - 0.24);
  vec3 danger = vec3(0.76, 0.03, 0.07);
  float hatch = inside * grown * stripes;
  float alpha = max(border * mix(dashes * 0.6, 1.0, vThreat.y), hatch * mix(0.62, 0.8, vThreat.y));
  if (alpha < 0.01) discard;
  vec3 color = mix(inkColor, danger, inside * vThreat.y);
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export const lengthOfMat = ({ variant }: Pick<Hazard, 'variant'>): number => Math.min(LONGEST, Math.max(0.7, mechanicOf(variant).reach * 2));

export function threatOf({ stage, progress, ticksLeft }: HazardPose, activeTicks: number): readonly [grown: number, solid: number] {
  if (stage === 'warning') return [progress, 0];
  if (stage === 'idle') return [0, Math.max(0, 1 - progress * 4)];
  const since = progress * activeTicks;
  return [1, Math.min(1, since / RISE_TICKS, Math.max(0.35, ticksLeft / RISE_TICKS))];
}

export class DangerMats {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly owned = new Owned();
  private readonly threats: InstancedBufferAttribute;

  constructor(size: number, hazards: readonly Hazard[], groundAt: GroundAt) {
    const geometry = this.owned.keep(new PlaneGeometry(1, 1, 3, 1).rotateX(-Math.PI / 2));
    const material = this.owned.keep(
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    );
    Object.assign(material.uniforms, inkUniform());
    const sizes = new InstancedBufferAttribute(new Float32Array(hazards.length * 2), 2);
    const lifts = new InstancedBufferAttribute(new Float32Array(hazards.length * 2), 2);
    this.threats = new InstancedBufferAttribute(new Float32Array(hazards.length * 3), 3);
    this.mesh = this.owned.keep(new InstancedMesh(geometry, material, Math.max(1, hazards.length)));
    this.mesh.count = hazards.length;
    const matrix = new Matrix4();
    hazards.forEach((hazard, index) => {
      const { cell, axis } = hazard;
      const [x, z] = [centreX(size, cell), centreZ(size, cell)];
      const y = groundAt(x, z);
      const riseAt = (end: number): number => (axis === 'x' ? groundAt(x + end, z) : groundAt(x, z - end)) - y;
      const length = lengthOfMat(hazard);
      matrix
        .makeRotationY(axis === 'x' ? 0 : Math.PI / 2)
        .scale(new Vector3(length, 1, DEPTH))
        .setPosition(x, y + HEIGHT, z);
      this.mesh.setMatrixAt(index, matrix);
      sizes.setXY(index, length, DEPTH);
      lifts.setXY(index, riseAt(-LIFTED_REACH), riseAt(LIFTED_REACH));
    });
    geometry.setAttribute('size', sizes);
    geometry.setAttribute('lift', lifts);
    geometry.setAttribute('threat', this.threats);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  show(index: number, grown: number, solid: number, heading = 0): void {
    this.threats.setXYZ(index, grown, solid, heading);
    this.threats.needsUpdate = true;
  }

  hide(index: number): void {
    this.show(index, 0, -1);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
