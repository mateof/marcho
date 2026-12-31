import { Color } from 'three';
import { FaceSculptor, type FaceSpec, onHead } from '../face';
import { hairCap, lock } from '../hair';
import { mix } from '../math';
import { scraper } from '../wardrobe/scraper';
import type { Person } from './person';

const HAIR = 0x5a3428;
const STREAK = 0x7d4a34;

const FACE: FaceSpec = {
  skin: 0xd68f63,
  blush: 0xc9503f,
  jaw: 1.06,
  eye: { x: 0.34, y: 0.05, width: 0.23, height: 0.26, iris: 0x2f8fc4, lid: 0.7, lash: 0 },
  brow: { color: HAIR, y: 0.43, length: 0.44, thickness: 0.032, arch: 0.04, tilt: -0.13 },
  nose: { width: 0.05, height: 0.042, depth: 0.05, y: -0.15 },
  lips: 0.03,
  smile: { width: 0.2, curve: 0.06, skew: -0.04, y: -0.47, color: 0xf08a7a },
};

const beardLift = (around: number, up: number): number => {
  const mouth = Math.exp(-((around / 0.31) ** 2) - ((up + 0.45) / 0.16) ** 2);
  return Math.max(-0.012, 0.045 - mouth * 0.075);
};

export const suso: Person = {
  name: 'Suso',
  trade: 'percebeiro',
  skin: FACE.skin,
  hair: { color: HAIR, streak: STREAK },
  outfit: { head: 'beanie', body: 'neoprene', extra: 'barnacles', shoes: 'booties', thread: 'rope' },
  head(sculpt) {
    new FaceSculptor(sculpt, FACE).head().nose(0xe08a66).mouths('even');
    hairCap(sculpt, { color: HAIR, streak: STREAK, lift: 0.034, columns: 14, rows: 2, flare: (around) => Math.max(0, Math.abs(around) - 1.2) * 0.04, line: (around) => (Math.abs(around) > 1.3 ? -0.46 : 0.72 - Math.abs(around) * 0.1) });
    const columns = 12;
    const base = new Color(HAIR);
    const streak = new Color(STREAK);
    sculpt.grid({
      columns,
      rows: 4,
      relief: 'knots',
      bone: 'head',
      color: ({ u, v }) => base.clone().lerp(streak, ((Math.round(u * columns) + Math.round(v * 4)) % 2) * 0.7),
      at: (u, v) => {
        const around = (0.5 - u) * 3.1;
        const side = Math.abs(around) / 1.55;
        const top = mix(-0.27, 0.12, Math.max(0, side - 0.42) / 0.58) - Math.max(0, 0.18 - side) * 0.12;
        const up = mix(-1.22, top, v);
        const wave = v === 0 ? 0 : (Math.round(u * columns) % 2) * 0.012;
        const edge = -0.008;
        const hem = u === 0 || u === 1;
        const lift = v === 1 || hem ? edge : beardLift(around, up) + (1 - v) * 0.02 + wave;
        const found = onHead(around, up, lift, FACE);
        found.y -= Math.max(0, 1 - v - 0.35) * 0.05;
        return found;
      },
    });
    for (const side of [-1, 1]) {
      const near = onHead(side * 0.03, -0.27, 0.036, FACE);
      const middle = onHead(side * 0.2, -0.31, 0.046, FACE);
      const far = onHead(side * 0.4, -0.26, 0.042, FACE);
      const tip = onHead(side * 0.52, -0.14, 0.04, FACE);
      lock(sculpt, { points: [near, middle, far, tip].map(({ x, y, z }) => [x, y, z] as const), sizes: [0.024, 0.034, 0.024, 0], color: STREAK, tip: HAIR, front: [0, 0, 1], sides: 4 });
    }
    for (const [across, reach, thick] of [[-0.3, 0.13, 0.05], [-0.08, 0.17, 0.058], [0.16, 0.15, 0.05]]) {
      const [root, middle, tip] = [[across, 0.8, 0.02], [across + reach, 0.62, 0.045], [across + reach * 2.6, 0.56, 0.03]].map(([around, up, lift]) => onHead(around, up, lift));
      lock(sculpt, { points: [root, middle, tip].map(({ x, y, z }) => [x, y, z] as const), sizes: [thick, thick * 0.9, 0], flat: 0.5, color: STREAK, tip: HAIR, front: [0, 0.4, 1] });
    }
  },
  prop(sculpt) {
    sculpt.hidden('prop', [-0.376, 0.44, 0.03], (piece) => scraper(piece, 'foreArmR', [-0.318, 0.63, -0.09], [-0.468, -0.01, 0.235], [1, 0, 0]));
  },
};
