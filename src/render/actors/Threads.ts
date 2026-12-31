import { Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { EAST, neighbour, opposite, SOUTH } from '../../sim/maze/grid';
import type { Level, MatchState } from '../../sim/types';
import { INK_HEAD, inkUniform } from '../core/ink';
import { Owned } from '../core/Owned';
import { PLAYER_COLOURS } from '../core/palette';
import { type GroundAt, groundOf, isHilly } from '../maze/ground';
import { drape, laneOf, MOST_SPANS, type Span, ThreadTrail } from './threadPieces';

const LOOSE_ENDS = 2;
const OUT_OF_SIGHT: Span = [[0, -50, 0], [0, -50, 0]];

const VERTEX = `
attribute vec4 ends;
attribute vec2 rise;
attribute vec3 tint;
attribute vec2 style;
varying vec2 vSpot;
varying vec3 vPlace;
varying vec3 vTint;
flat varying vec2 vStyle;
flat varying float vLength;
void main() {
  vec3 way = vec3(ends.z - ends.x, rise.y - rise.x, ends.w - ends.y);
  float span = length(way);
  vec3 along = span > 0.001 ? way / span : vec3(1.0, 0.0, 0.0);
  float level = length(along.xz);
  vec3 across = level > 0.05 ? vec3(-along.z, 0.0, along.x) / level : vec3(1.0, 0.0, 0.0);
  float reach = 0.42;
  vSpot = vec2(position.x * (span + reach * 2.0), position.y * reach * 2.0);
  vec3 place = vec3(ends.x + ends.z, rise.x + rise.y, ends.y + ends.w) * 0.5 + along * vSpot.x + across * vSpot.y;
  vLength = span * 0.5;
  vTint = tint;
  vStyle = style;
  vPlace = vec3(place.x, place.y + 0.04 + style.x * 0.004, place.z);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPlace, 1.0);
}`;

const FRAGMENT = `
${INK_HEAD}
varying vec3 vPlace;
varying vec2 vSpot;
varying vec3 vTint;
flat varying vec2 vStyle;
flat varying float vLength;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  float walked = vPlace.x + vPlace.z;
  float past = max(abs(vSpot.x) - vLength, 0.0);
  float side = vSpot.y;
  float wide = 0.105;
  float gap = 0.0;
  if (vStyle.x > 2.5) side += (abs(fract(walked * 1.25) - 0.5) * 4.0 - 1.0) * 0.09 * step(past, 0.001);
  if (vStyle.x > 1.5 && vStyle.x < 2.5) wide = 0.045 + 0.085 * sqrt(max(0.0, 1.0 - pow(abs(fract(walked * 2.2) - 0.5) * 2.2, 2.0)));
  if (vStyle.x > 0.5 && vStyle.x < 1.5) gap = step(0.62, fract(walked * 1.1));
  float strand = length(vec2(past, side)) - wide;
  float twist = walked * 7.0;
  if (vStyle.y > 1.5) {
    float swing = sin(walked * 3.9) * 0.15;
    float first = length(vec2(past, side - swing)) - wide * 0.9;
    float second = length(vec2(past, side + swing)) - wide * 0.9;
    side = first < second ? side - swing : side + swing;
    strand = min(first, second);
    gap = 0.0;
  }
  float ink = fill(strand - 0.075);
  if (ink < 0.01) discard;
  float ply = 0.78 + 0.22 * smoothstep(0.2, 0.55, abs(fract(twist * 0.5 + side * 3.2) - 0.5) * 2.0);
  float round = 1.0 - pow(clamp(abs(side) / 0.13, 0.0, 1.0), 2.0) * 0.3;
  float wool = fill(strand);
  gl_FragDepth = gl_FragCoord.z - wool * 0.00004;
  vec3 color = mix(inkColor, vTint * ply * round, wool * (1.0 - gap));
  gl_FragColor = vec4(color, ink);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Threads {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  readonly trails: ThreadTrail[];
  private readonly owned = new Owned();
  private readonly ends: InstancedBufferAttribute;
  private readonly rises: InstancedBufferAttribute;
  private readonly styles: InstancedBufferAttribute;
  private readonly tints: InstancedBufferAttribute;
  private readonly slots: number[][][];
  private readonly groundAt: GroundAt;
  private readonly spansPerEnd: number;
  private used: number;

  constructor(level: Level, players: number) {
    const { size, passages } = level;
    this.trails = Array.from({ length: players }, (_, player) => new ThreadTrail(size, laneOf(player)));
    this.slots = this.trails.map(() => []);
    this.groundAt = groundOf(level);
    this.spansPerEnd = isHilly(level) ? MOST_SPANS : 1;
    this.used = players * LOOSE_ENDS * this.spansPerEnd;
    let edges = 0;
    passages.forEach((sides, cell) => {
      for (const side of [EAST, SOUTH]) {
        const next = neighbour(size, cell, side);
        if (next >= 0 && ((sides >> side) | (passages[next] >> opposite(side))) & 1) edges += 1;
      }
    });
    const most = this.used + edges * players * this.spansPerEnd;
    const plane = new PlaneGeometry(1, 1);
    const geometry = this.owned.keep(new InstancedBufferGeometry());
    geometry.setIndex(plane.index);
    geometry.setAttribute('position', plane.getAttribute('position'));
    this.ends = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.rises = new InstancedBufferAttribute(new Float32Array(most * 2), 2);
    this.tints = new InstancedBufferAttribute(new Float32Array(most * 3), 3);
    this.styles = new InstancedBufferAttribute(new Float32Array(most * 2), 2);
    geometry.setAttribute('ends', this.ends);
    geometry.setAttribute('rise', this.rises);
    geometry.setAttribute('tint', this.tints);
    geometry.setAttribute('style', this.styles);
    geometry.instanceCount = this.used;
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, transparent: true }));
    Object.assign(material.uniforms, inkUniform());
    for (let player = 0; player < players; player++) for (const slot of this.looseSlots(player)) this.dye(slot, player, 1);
    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  update({ players }: MatchState, places: readonly { x: number; z: number }[]): void {
    this.trails.forEach((trail, player) => {
      const { thread } = players[player];
      for (const index of trail.follow(thread)) {
        const { from, to, plies } = trail.strands[index];
        const spans = drape(from, to, this.groundAt);
        const slots = (this.slots[player][index] ??= spans.map(() => this.used++));
        spans.forEach((span, piece) => this.stretch(slots[piece], span));
        for (const slot of slots) this.dye(slot, player, plies);
      }
      this.tie(player, trail, thread, places[player]);
    });
    this.mesh.geometry.instanceCount = this.used;
    this.ends.needsUpdate = true;
    this.rises.needsUpdate = true;
  }

  private looseSlots(player: number): number[] {
    const count = LOOSE_ENDS * this.spansPerEnd;
    return Array.from({ length: count }, (_, end) => player * count + end);
  }

  private stretch(slot: number, [from, to]: Span): void {
    this.ends.setXYZW(slot, from[0], from[2], to[0], to[2]);
    this.rises.setXY(slot, from[1], to[1]);
  }

  private tie(player: number, trail: ThreadTrail, thread: readonly number[], place: { x: number; z: number }): void {
    const last = trail.spot(thread[thread.length - 1]);
    const before = thread.length > 1 ? trail.spot(thread[thread.length - 2]) : last;
    const isJoined = Math.abs(before[0] - last[0]) + Math.abs(before[1] - last[1]) < 4;
    const middle: readonly [number, number] = isJoined ? [(before[0] + last[0]) / 2, (before[1] + last[1]) / 2] : last;
    const spans = [...drape(isJoined ? before : last, middle, this.groundAt), ...drape(middle, [place.x, place.z], this.groundAt)];
    this.looseSlots(player).forEach((slot, index) => this.stretch(slot, spans[index] ?? OUT_OF_SIGHT));
  }

  private dye(slot: number, player: number, plies: number): void {
    const { r, g, b } = new Color(PLAYER_COLOURS[player % PLAYER_COLOURS.length]);
    this.tints.setXYZ(slot, r, g, b);
    this.styles.setXY(slot, player % PLAYER_COLOURS.length, plies);
    this.tints.needsUpdate = true;
    this.styles.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
