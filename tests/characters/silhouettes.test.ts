import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { poseAt } from '../../src/characters/animation/Animator';
import { CAST, ROLE_IDS, type Role, type RoleId } from '../../src/characters/cast';
import { boneMatrices } from '../../src/characters/Flock';
import { posed } from './crossings';

const CAMERA = (58 * Math.PI) / 180;
const PERSON_HEIGHT = 1.5;
const PERSON_PIXELS = 54;
const SIZE = 180;
const SCALE = PERSON_PIXELS / (PERSON_HEIGHT * Math.cos(CAMERA) + 0.5 * Math.sin(CAMERA));
const ALIKE = 0.82;
const FEWEST_PIXELS = 60;
const TURNS = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

const SAME_KIND: readonly (readonly RoleId[])[] = [
  ['maruxa', 'dorinda', 'suso', 'carmina', 'pura', 'anxo'],
  ['cans', 'faisca', 'roque'],
  ['herminia', 'avelino'],
  ['moncho', 'pintor'],
  ['tuna', 'pandeireta', 'guitarra'],
];

const ACTION: Partial<Record<RoleId, string>> = {
  herminia: 'idle', avelino: 'idle', quico: 'sure', farruco: 'play', balbina: 'spin', chelo: 'drive', remedios: 'peel', fuco: 'taut', moncho: 'turnHigh', peliqueiro: 'run', xabaril: 'run', cans: 'run', faisca: 'run', roque: 'run', polbo: 'watching', centola: 'sit', pementos: 'flame', lector: 'double', onda: 'run', necoras: 'raise', percebes: 'idle', berberechos: 'warning', navallas: 'out', pintor: 'turnHigh', evaristo: 'run', marea: 'flood', vento: 'blow', refacho: 'run', farol: 'watching', charcos: 'burst', saba: 'drop', nasas: 'snap', muino: 'jump', moa: 'run', ferreiro: 'warning', arqueologa: 'watching', guerreiro: 'run', bola: 'jingle', luces: 'double', gargola: 'flame', paraugas: 'out',
};

function silhouette(id: RoleId, turn: number): Set<number> {
  const role: Role = CAST[id];
  const clip = role.clips[ACTION[id] ?? 'run'];
  const pose = poseAt(clip, clip.seconds * 0.45);
  const sculpt = role.sculpt();
  for (const [name, share] of Object.entries(pose.faces)) for (const [index, delta] of sculpt.data.morphs.get(name) ?? []) delta.forEach((value, axis) => {
    sculpt.data.positions[index * 3 + axis] += value * share;
  });
  const { points, triangles } = posed(sculpt, boneMatrices(role.bones, pose));
  const flat = points.map((point) => {
    const turned = point.clone().applyAxisAngle(new Vector3(0, 1, 0), turn);
    return [turned.x * SCALE, (turned.y * Math.cos(CAMERA) - turned.z * Math.sin(CAMERA)) * SCALE] as const;
  });
  const used = triangles.flat();
  const middle = [0, 1].map((axis) => (Math.min(...used.map((index) => flat[index][axis])) + Math.max(...used.map((index) => flat[index][axis]))) / 2);
  const dark = new Set<number>();
  for (const corners of triangles) {
    const [a, b, c] = corners.map((index) => [flat[index][0] - middle[0] + SIZE / 2, flat[index][1] - middle[1] + SIZE / 2] as const);
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.floor(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) {
      for (let x = Math.floor(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        const first = ((b[0] - px) * (c[1] - py) - (b[1] - py) * (c[0] - px)) / area;
        const second = ((c[0] - px) * (a[1] - py) - (c[1] - py) * (a[0] - px)) / area;
        if (first >= 0 && second >= 0 && first + second <= 1) dark.add(y * SIZE + x);
      }
    }
  }
  return dark;
}

function likeness(one: ReadonlySet<number>, other: ReadonlySet<number>): number {
  let shared = 0;
  for (const pixel of one) if (other.has(pixel)) shared++;
  return shared / (one.size + other.size - shared);
}

const shadows = new Map(ROLE_IDS.map((id) => [id, TURNS.map((turn) => silhouette(id, turn))]));
const average = (one: RoleId, other: RoleId): number => TURNS.reduce((sum, _, index) => sum + likeness(shadows.get(one)?.[index] ?? new Set(), shadows.get(other)?.[index] ?? new Set()), 0) / TURNS.length;

describe('silhouettes seen from the game camera', () => {
  it.each(ROLE_IDS)('%s leaves enough dark pixels to be noticed', (id) => {
    for (const shadow of shadows.get(id) ?? []) expect(shadow.size).toBeGreaterThan(FEWEST_PIXELS);
  });

  it.each(ROLE_IDS)('%s is not mistaken for anybody else in black', (id) => {
    const others = ROLE_IDS.filter((other) => other !== id && !SAME_KIND.some((kind) => kind.includes(id) && kind.includes(other)));
    const twins = others.map((other) => [other, average(id, other)] as const).filter(([, share]) => share > ALIKE);
    expect(twins).toEqual([]);
  });

  it.each(SAME_KIND.map((kind) => [kind.join(', '), kind] as const))('%s still differ from each other', (_, kind) => {
    kind.forEach((id, index) => {
      for (const other of kind.slice(index + 1)) expect(average(id, other), `${id} ${other}`).toBeLessThan(0.93);
    });
  });
});
