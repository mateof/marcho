import { Color, Float32BufferAttribute, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { centreX, centreZ } from '../../sim/space';
import { MAZE, STREAM } from '../../sim/tuning';
import type { Level, Stream, StreamKind } from '../../sim/types';
import { Owned } from '../core/Owned';
import { PALETTE } from '../core/palette';
import type { ShapeBuilder, Triple } from '../core/ShapeBuilder';
import type { GroundAt } from './ground';
import { scatter } from './wallLayout';

const CHANNELS: Record<StreamKind, number> = { leap: STREAM.width, ford: STREAM.fordReach * 2, bridge: 1.5 };
const HURRIES: Record<StreamKind, number> = { leap: 1, ford: 0.4, bridge: 0.7 };
const WATER_BELOW = 0.13;
const BANK = [0xa79ca8, 0x8d8290, 0xbcb1b9] as const;
const SLAB = 0xe4d9d2;
const PLANKS = [0xb9824c, 0xa8713f] as const;
const RAIL = 0x7a4a28;
const SLABS = [[-0.86, -0.72], [-0.8, 0.12], [-0.9, 0.9], [0, -0.42], [0.06, 0.5], [0.86, -0.84], [0.8, 0.02], [0.88, 0.86]] as const;

export const channelOf = ({ kind }: Pick<Stream, 'kind'>): number => CHANNELS[kind];

type Piece = (size: Triple, at: Triple, color: number, chamfer?: number) => void;

function leap(put: Piece): void {
  for (const bank of [-1, 1]) {
    put([0.52, 0.03, MAZE.corridor], [bank * (CHANNELS.leap / 2 + 0.22), 0.005, 0], PALETTE.ink, 0);
    put([0.3, 0.12, MAZE.corridor], [bank * (CHANNELS.leap / 2 + 0.2), 0.06, 0], SLAB, 0.03);
    for (const end of [-1, 1]) put([0.4, 0.62, 0.36], [bank * (CHANNELS.leap / 2 + 0.24), 0.3, end * 1.06], SLAB, 0.1);
  }
}

function ford(shape: ShapeBuilder): void {
  SLABS.forEach(([along, across], index) => {
    shape.cylinder(0.33, 0.37, 0.16, 7, PALETTE.ink, { at: [along, -0.115, across], turn: [0, index, 0], scale: [1.14, 1, 1.14] });
    shape.cylinder(0.33, 0.36, 0.16, 7, SLAB, { at: [along, -0.065, across], turn: [0, index, 0] });
  });
}

function bridge(put: Piece): void {
  const planks = 6;
  const long = CHANNELS.bridge + 0.5;
  for (let plank = 0; plank < planks; plank++) put([long / planks - 0.05, 0.1, 2.3], [((plank + 0.5) / planks - 0.5) * long, -0.02, 0], PLANKS[plank % 2], 0.02);
  for (const side of [-1, 1]) {
    put([long, 0.12, 0.13], [0, 0.5, side * 1.13], RAIL, 0.03);
    for (const post of [-0.46, 0, 0.46]) put([0.15, 0.6, 0.17], [post * long, 0.26, side * 1.13], RAIL, 0.03);
  }
}

export function buildCrossings(shape: ShapeBuilder, { size, seed, streams }: Level, groundAt: GroundAt): void {
  for (const { cell, axis, kind } of streams) {
    const [x, z] = [centreX(size, cell), centreZ(size, cell)];
    shape.placed([x, groundAt(x, z), z], axis === 'x' ? 0 : -Math.PI / 2, (part) => {
      const put: Piece = (box, at, color, chamfer) => part.box(box, color, { at }, chamfer);
      const edge = CHANNELS[kind] / 2;
      const stones = kind === 'bridge' ? 5 : 8;
      for (const bank of [-1, 1]) {
        put([0.1, 0.5, MAZE.cell], [bank * (edge + 0.03), -0.27, 0], BANK[1], 0);
        for (let stone = 0; stone < stones; stone++) {
          const chance = scatter(cell, stone + bank * 20, seed);
          put([0.18 + chance * 0.16, 0.22, MAZE.cell / stones - 0.04], [bank * (edge + 0.05), -0.07, ((stone + 0.5) / stones - 0.5) * MAZE.cell], BANK[Math.floor(chance * 3)], 0.05);
        }
        put([edge * 2, 0.4, 0.1], [0, -0.1, bank * (MAZE.corridor / 2 + 0.02)], PALETTE.ink, 0.02);
      }
      if (kind === 'leap') leap(put);
      else if (kind === 'ford') ford(part);
      else bridge(put);
    });
  }
}

const VERTEX = `
attribute vec2 flow;
attribute vec2 stream;
varying vec2 vFlow;
varying vec2 vStream;
void main() {
  vFlow = flow;
  vStream = stream;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = `
uniform float seconds;
uniform vec3 deep;
uniform vec3 shallow;
varying vec2 vFlow;
varying vec2 vStream;
float fill(float edge) { return 1.0 - smoothstep(-fwidth(edge), fwidth(edge), edge); }
void main() {
  float bank = vStream.x - abs(vFlow.x);
  float wander = sin(vFlow.y * 3.1 + seconds * 1.3) * 0.05;
  vec3 color = mix(shallow, deep, smoothstep(0.05, 0.4, bank) * vStream.y);
  float lane = (vFlow.x + wander) * 4.5;
  float streak = fract(vFlow.y * 0.62 - seconds * 0.9 * vStream.y + floor(lane) * 0.37);
  float line = max(abs(fract(lane) - 0.5) - 0.13, abs(streak - 0.5) - 0.24);
  color = mix(color, vec3(0.93, 0.99, 1.0), fill(line) * 0.8);
  color = mix(color, vec3(0.94, 0.99, 1.0), fill(bank - 0.13 - wander * 0.6) * 0.9);
  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Water {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly owned = new Owned();

  constructor({ size, streams }: Level, groundAt: GroundAt) {
    const sheets = streams.map((stream) => {
      const { cell, axis, kind } = stream;
      const wide = channelOf(stream);
      const sheet = new PlaneGeometry(wide, MAZE.cell).rotateX(-Math.PI / 2);
      const place = sheet.getAttribute('position');
      const corners = Array.from({ length: place.count }, (_, corner) => corner);
      sheet.setAttribute('flow', new Float32BufferAttribute(corners.flatMap((corner) => [place.getX(corner), place.getZ(corner)]), 2));
      sheet.setAttribute('stream', new Float32BufferAttribute(corners.flatMap(() => [wide / 2, HURRIES[kind]]), 2));
      const [x, z] = [centreX(size, cell), centreZ(size, cell)];
      return sheet.rotateY(axis === 'x' ? 0 : -Math.PI / 2).translate(x, groundAt(x, z) - WATER_BELOW, z);
    });
    const uniforms = { seconds: { value: 0 }, deep: { value: new Color(0x1d7fa6) }, shallow: { value: new Color(0x5cc6d8) } };
    const material = this.owned.keep(new ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms }));
    this.mesh = new Mesh(this.owned.keep(mergeGeometries(sheets) as PlaneGeometry), material);
    sheets.forEach((sheet) => sheet.dispose());
  }

  update(seconds: number): void {
    this.mesh.material.uniforms.seconds.value = seconds;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.owned.dispose();
  }
}
