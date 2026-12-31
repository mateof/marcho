import { BufferGeometry, Color, Float32BufferAttribute, Sphere, Vector3 } from 'three';
import { type Quarter, quarterAt } from './quarters';
import { scatter } from './wallLayout';

export const SEA_LEVEL = -0.75;
export const SHORE = 11;
const CORNER = 7;
const STEPS = 184;
const STRETCH = 23;

const PROFILES: Record<Quarter, readonly (readonly [out: number, y: number, color: number])[]> = {
  corredoira: [[0, 0, 0xcdb988], [1.4, 0, 0x9aa86a], [5, 0.05, 0x8a9e5c], [9, -0.1, 0x7a8f55], [10.6, -0.7, 0x77705a], [12.5, -2, 0x4f5a5a]],
  praia: [[0, 0, 0xe0b27a], [1.4, 0, 0xe4b983], [5, -0.05, 0xeac592], [9, -0.4, 0xe3bb87], [11.6, -0.85, 0xc39d72], [14.5, -2, 0x3f8f96]],
  peirao: [[0, 0, 0xc9dbdb], [1.4, 0, 0xd3e2e1], [5, 0, 0xc6d8d8], [9.4, 0, 0xb4c9cd], [9.6, 0.02, 0x8397a5], [9.7, -2, 0x43586b]],
  praza: [[0, 0, 0xdcc7b0], [1.4, 0, 0xe8d6c0], [5, 0, 0xe3cfb8], [9.4, 0, 0xd8c1aa], [9.6, 0.02, 0xb58a83], [9.7, -2, 0x5b4460]],
};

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

export function buildCoast(half: number, seed: number): BufferGeometry[] {
  const rings = PROFILES.praia.length;
  const positions: number[] = [];
  const colors: number[] = [];
  const indices: number[] = [];
  const color = new Color();
  for (let step = 0; step <= STEPS; step++) {
    const spot = step % STEPS;
    const share = spot / STEPS;
    const quarter = quarterAt(seed, ...outline(half, 5, CORNER, share));
    const isWild = quarter === 'corredoira' || quarter === 'praia';
    const wander = isWild ? (scatter(spot, 7, seed) - 0.5) * 1.5 : 0;
    PROFILES[quarter].forEach(([out, y, tint], ring) => {
      const [x, z] = outline(half, out + (ring > 2 ? wander : 0), ring === 0 ? 0.01 : Math.min(CORNER, out + 0.5) + Math.max(0, out - CORNER) * 0.5, share);
      positions.push(x, y - 0.015, z);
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
