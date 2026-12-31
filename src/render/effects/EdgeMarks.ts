import { Color, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import type { Area, CameraRig } from '../CameraRig';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { GroundAt } from '../maze/ground';

export interface EdgeMark {
  x: number;
  z: number;
  kind: 'exit' | 'chaser' | 'mover' | 'gull' | 'shell' | 'cloud';
}

export interface Point {
  x: number;
  y: number;
}

export interface EdgeSpot extends Point {
  turnX: number;
  turnY: number;
}

const MOST = 8;
const UNIT = 19;
export const MARK_REACH = UNIT * 1.35;
const SLIDE = 4;
const KINDS = { exit: 0, chaser: 1, mover: 2, gull: 3, shell: 4, cloud: 5 } as const;
const COLOURS = { exit: PALETTE.maize, chaser: PALETTE.danger, mover: PALETTE.lilac, gull: PALETTE.cal, shell: 0xff9d76, cloud: 0xc3cde2 } as const;

function pointAlong({ left, top, width, height }: Area, walked: number): Point {
  const around = (width + height) * 2;
  let rest = ((walked % around) + around) % around;
  if (rest < width) return { x: left + rest, y: top };
  rest -= width;
  if (rest < height) return { x: left + width, y: top + rest };
  rest -= height;
  if (rest < width) return { x: left + width - rest, y: top + height };
  return { x: left, y: top + height - (rest - width) };
}

function walkedTo({ left, top, width, height }: Area, from: Point, turnX: number, turnY: number): number {
  const across = turnX === 0 ? Infinity : ((turnX > 0 ? left + width : left) - from.x) / turnX;
  const down = turnY === 0 ? Infinity : ((turnY > 0 ? top + height : top) - from.y) / turnY;
  if (across < down) {
    const y = from.y + turnY * across - top;
    return turnX > 0 ? width + y : width * 2 + height * 2 - y;
  }
  const x = from.x + turnX * down - left;
  return turnY > 0 ? width * 2 + height - x : x;
}

const gapTo = ({ x, y }: Point, { left, top, width, height }: Area): number =>
  Math.hypot(Math.max(left - x, 0, x - left - width), Math.max(top - y, 0, y - top - height));

export function edgeSpots(frame: Area, covered: readonly Area[], from: Point, ways: readonly Point[]): EdgeSpot[] {
  const ring = { left: frame.left + MARK_REACH, top: frame.top + MARK_REACH, width: Math.max(1, frame.width - MARK_REACH * 2), height: Math.max(1, frame.height - MARK_REACH * 2) };
  const spots: EdgeSpot[] = [];
  const isClear = (point: Point): boolean =>
    covered.every((area) => gapTo(point, area) >= MARK_REACH) && spots.every(({ x, y }) => Math.hypot(point.x - x, point.y - y) >= MARK_REACH * 2);
  for (const { x, y } of ways) {
    const long = Math.hypot(x, y) || 1;
    const [turnX, turnY] = [x / long, y / long];
    const walked = walkedTo(ring, from, turnX, turnY);
    let point = pointAlong(ring, walked);
    for (let slide = SLIDE; !isClear(point) && slide < ring.width + ring.height; slide += SLIDE) {
      point = [slide, -slide].map((step) => pointAlong(ring, walked + step)).find(isClear) ?? point;
    }
    spots.push({ ...point, turnX, turnY });
  }
  return spots;
}

const VERTEX = `
attribute vec4 place;
attribute vec3 tint;
attribute float kind;
uniform vec2 screen;
varying vec2 vSpot;
varying vec2 vSign;
varying vec3 vTint;
flat varying float vKind;
void main() {
  vSpot = position.xy * 2.8;
  vTint = tint;
  vKind = kind;
  vec2 way = place.zw;
  vec2 across = vec2(-way.y, way.x);
  vec2 off = across * vSpot.x + way * vSpot.y;
  vSign = vec2(off.x, -off.y);
  vec2 at = place.xy + off * ${UNIT.toFixed(1)};
  gl_Position = vec4(at.x / screen.x * 2.0 - 1.0, 1.0 - at.y / screen.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform vec3 ink;
varying vec2 vSpot;
varying vec2 vSign;
varying vec3 vTint;
flat varying float vKind;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
float arrow(vec2 p) { return max(abs(p.x) * 0.86 + p.y * 0.5 - 0.62, -p.y - 0.28); }
float wings(vec2 p) {
  float along = abs(p.x) / 0.6;
  return max((abs(p.y + 0.14 - 0.24 * sin(min(along, 1.0) * 3.0)) - 0.15 * sqrt(max(0.0, 1.0 - along))) * 0.7, abs(p.x) - 0.6);
}
float fan(vec2 p) { return max(length(p + vec2(0.0, 0.34)) - 0.72, abs(p.x) - (p.y + 0.42) * 0.9 - 0.05); }
float cloud(vec2 p) { return min(length(vec2(p.x, p.y - 0.12)) - 0.28, length(vec2(abs(p.x) - 0.26, p.y + 0.08)) - 0.2); }
void main() {
  float body = min(length(vSpot) - 0.72, arrow(vSpot - vec2(0.0, 0.62)));
  float alpha = fill(body - 0.14);
  if (alpha < 0.01) discard;
  vec3 color = mix(ink, vTint, fill(body));
  float sign = vKind < 0.5
    ? max(abs(vSign.x) - 0.3, abs(vSign.y) - 0.38)
    : vKind < 1.5
      ? min(max(abs(vSign.x) - 0.13 - vSign.y * 0.08, abs(vSign.y - 0.14) - 0.32), length(vSign + vec2(0.0, 0.4)) - 0.14)
      : vKind > 4.5
        ? cloud(vSign)
        : vKind > 3.5
          ? fan(vSign)
          : vKind > 2.5
            ? wings(vSign)
            : min(length(vSign - vec2(0.0, 0.06)) - 0.34, max(abs(vSign.x) - 0.42, abs(vSign.y + 0.28) - 0.1));
  color = mix(color, ink, fill(sign));
  gl_FragColor = vec4(color, alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class EdgeMarks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  frame: Area | null = null;
  covered: readonly Area[] = [];
  private readonly owned = new Owned();
  private readonly places = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly tints = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
  private readonly kinds = new InstancedBufferAttribute(new Float32Array(MOST), 1);

  constructor(private readonly groundAt: GroundAt = () => 0) {
    const plane = new PlaneGeometry(1, 1);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    geometry.setAttribute('place', this.places);
    geometry.setAttribute('tint', this.tints);
    geometry.setAttribute('kind', this.kinds);
    geometry.instanceCount = 0;
    const material = this.owned.keep(
      new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, depthTest: false, uniforms: { ink: { value: new Color(PALETTE.ink) }, screen: { value: new Vector2(1, 1) } } }),
    );
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 15;
  }

  update(centre: { x: number; z: number }, { camera, size: [width, height] }: CameraRig, marks: readonly EdgeMark[]): void {
    const onScreen = (x: number, y: number, z: number): Point => {
      const { x: across, y: up } = new Vector3(x, y, z).project(camera);
      return { x: ((across + 1) / 2) * width, y: ((1 - up) / 2) * height };
    };
    const ground = this.groundAt(centre.x, centre.z);
    const from = onScreen(centre.x, ground, centre.z);
    const shown = marks.slice(0, MOST);
    const ways = shown.map(({ x, z }) => {
      const away = Math.hypot(x - centre.x, z - centre.z) || 1;
      const ahead = onScreen(centre.x + (x - centre.x) / away, ground + (this.groundAt(x, z) - ground) / away, centre.z + (z - centre.z) / away);
      return { x: ahead.x - from.x, y: ahead.y - from.y };
    });
    const spots = edgeSpots(this.frame ?? { left: 0, top: 0, width, height }, this.covered, from, ways);
    spots.forEach(({ x, y, turnX, turnY }, index) => {
      const { kind } = shown[index];
      this.places.setXYZW(index, x, y, turnX, turnY);
      const { r, g, b } = new Color(COLOURS[kind]);
      this.tints.setXYZ(index, r, g, b);
      this.kinds.setX(index, KINDS[kind]);
    });
    this.mesh.material.uniforms.screen.value.set(width, height);
    const count = spots.length;
    this.mesh.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    for (const attribute of [this.places, this.tints, this.kinds]) attribute.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
