import { BufferGeometry, Color, Float32BufferAttribute, Sphere, Vector3 } from 'three';
import type { ZoneLooks } from '../maps';
import type { GroundAt } from './ground';
import { scatter } from './wallLayout';
import { zoneAt } from './zones';

export const SEA_LEVEL = -0.75;
export const LAND_LEVEL = -0.2;
export const SHORE = 11;
const CORNER = 7;
const STEPS = 184;
const STRETCH = 23;

function outline(half: number, out: number, corner: number, share: number): readonly [x: number, z: number] {
  const reach = half + out;
  const straight = reach - corner;
  const side = Math.floor(share * 4) % 4;
  const arc = (Math.PI / 2) * corner;
  const walked = (share * 4 - Math.floor(share * 4)) * (straight * 2 + arc);
  let x = reach;
  let z = walked;
  if (walked >= straight + arc) [x, z] = [straight * 2 + arc - walked, reach];
  else if (walked > straight) {
    const turn = (walked - straight) / corner;
    [x, z] = [straight + Math.cos(turn) * corner, straight + Math.sin(turn) * corner];
  }
  for (let turn = 0; turn < side; turn++) [x, z] = [-z, x];
  return [x, z];
}

export function buildCoast(half: number, seed: number, zones: ZoneLooks, groundAt: GroundAt = () => 0): BufferGeometry[] {
  const rings = zones[0].shore.length;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new Color();
  for (let step = 0; step <= STEPS; step++) {
    const spot = step % STEPS;
    const share = spot / STEPS;
    const { shore, isWild } = zones[zoneAt(seed, ...outline(half, 5, CORNER, share))];
    const wander = isWild ? (scatter(spot, 7, seed) - 0.5) * 1.5 : 0;
    shore.forEach(([out, y, tint], ring) => {
      const [x, z] = outline(half, out + (ring > 2 ? wander : 0), ring === 0 ? 0.01 : Math.min(CORNER, out + 0.5) + Math.max(0, out - CORNER) * 0.5, share);
      positions.push(x, y + groundAt(x, z) - 0.015, z);
      color.set(tint).multiplyScalar(0.96 + scatter(spot, ring, seed) * 0.08);
      colors.push(color.r, color.g, color.b);
    });
    if (step === 0) continue;
    for (let ring = 0; ring < rings - 1; ring++) {
      const here = step * rings + ring;
      const before = here - rings;
      indices.push(before, here, before + 1, here, here + 1, before + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('glow', new Float32BufferAttribute(new Float32Array(positions.length / 3), 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const steps = Array.from({ length: STEPS / STRETCH }, (_, index) => index * STRETCH);
  return steps.map((from) => stretchOf(geometry, from * rings, (from + STRETCH + 1) * rings, indices.slice(from * (rings - 1) * 6, (from + STRETCH) * (rings - 1) * 6)));
}

function stretchOf(coast: BufferGeometry, from: number, to: number, indices: number[]): BufferGeometry {
  const stretch = new BufferGeometry();
  for (const name of ['position', 'normal', 'color', 'glow']) stretch.setAttribute(name, coast.getAttribute(name));
  stretch.setIndex(indices);
  const place = coast.getAttribute('position');
  stretch.boundingSphere = new Sphere().setFromPoints(Array.from({ length: to - from }, (_, index) => new Vector3().fromBufferAttribute(place, from + index)));
  return stretch;
}
