import type { Landmark, WalledZone, WalledZones } from '../index';
import { cobbles, earth, sand, slabs } from './floors';
import { cow, haystack, horreo, oak } from './landmarks/corredoira';
import { bollards, crane, lighthouse, nets } from './landmarks/peirao';
import { boulder, dorna, parasol } from './landmarks/praia';
import { bunting, bus, chapel, townHouse } from './landmarks/praza';
import { corredoiraPost, corredoiraRun } from './walls/corredoira';
import { distant } from './walls/distant';
import { peiraoPost, peiraoRun } from './walls/peirao';
import { praiaPost, praiaRun } from './walls/praia';
import { prazaPost, prazaRun } from './walls/praza';

const tree = (size: number): Landmark => ({ width: 3.4, out: 5.4, build: (shape, x, z) => oak(shape, x, z, size) });
const house = (color: number, height: number): Landmark => ({ width: 2.9, out: 5.8, build: (shape, x, z) => townHouse(shape, x, z, color, height) });
const shade = (color: number): Landmark => ({ width: 4.4, out: 5.2, build: (shape, x, z) => parasol(shape, x - 0.8, z, color) });
const rocks = (size: number): Landmark => ({ width: 4, out: 6.4, build: (shape, x, z) => boulder(shape, x, z, size) });
const beached = (turn: number, color: number): Landmark => ({ width: 4.8, out: 5.8, build: (shape, x, z) => dorna(shape, x, 0, z, turn, color) });
const hoist = (side: number): Landmark => ({ width: 6.4, out: 5, build: (shape, x, z) => crane(shape, x - side * 1.4, z, side) });

const corredoira: WalledZone = {
  place: 'corredoira',
  tones: { wall: 0x56684a, floor: 0xd9c79a },
  walls: { near: { run: corredoiraRun, post: corredoiraPost }, far: distant.corredoira },
  floor: { joints: 0xd9c79a, paint: earth },
  shore: [[0, 0, 0xcdb988], [1.4, 0, 0x9aa86a], [5, 0.05, 0x8a9e5c], [9, -0.1, 0x7a8f55], [10.6, -0.7, 0x77705a], [12.5, -2, 0x4f5a5a]],
  isWild: true,
  isWet: false,
  landmarks: [
    tree(1.15),
    { width: 5.6, out: 5.4, build: horreo },
    { width: 3.6, out: 5, build: (shape, x, z) => cow(shape, x, z, 1) },
    tree(1.25),
    { width: 3, out: 5.6, build: haystack },
    { width: 3.6, out: 5.6, build: (shape, x, z) => cow(shape, x, z, -1) },
    tree(0.95),
  ],
};

const praia: WalledZone = {
  place: 'praia',
  tones: { wall: 0x0e5c6b, floor: 0xe0b27a },
  walls: { near: { run: praiaRun, post: praiaPost }, far: distant.praia },
  floor: { joints: 0xe0b27a, paint: sand },
  shore: [[0, 0, 0xe0b27a], [1.4, 0, 0xe4b983], [5, -0.05, 0xeac592], [9, -0.4, 0xe3bb87], [11.6, -0.85, 0xc39d72], [14.5, -2, 0x3f8f96]],
  isWild: true,
  isWet: false,
  landmarks: [shade(0xff6b3d), rocks(1.35), beached(0.35, 0x2f8f9a), shade(0x3f7fd0), rocks(1), shade(0xe0467a), beached(-0.5, 0xe07b39)],
};

const peirao: WalledZone = {
  place: 'peirao',
  tones: { wall: 0x2f6f8f, floor: 0xdcebea },
  walls: { near: { run: peiraoRun, post: peiraoPost }, far: distant.peirao },
  floor: { joints: 0xb7ccd0, paint: slabs },
  shore: [[0, 0, 0xc9dbdb], [1.4, 0, 0xd3e2e1], [5, 0, 0xc6d8d8], [9.4, 0, 0xb4c9cd], [9.6, 0.02, 0x8397a5], [9.7, -2, 0x43586b]],
  isWild: false,
  isWet: true,
  landmarks: [
    { width: 4, out: 6, build: lighthouse },
    hoist(1),
    { width: 3.8, out: 5, build: nets },
    { width: 6.2, out: 7.6, build: bollards },
    hoist(-1),
    { width: 3.8, out: 6, build: nets },
  ],
};

const praza: WalledZone = {
  place: 'praza',
  tones: { wall: 0x8a3f5c, floor: 0xebdcc8 },
  walls: { near: { run: prazaRun, post: prazaPost }, far: distant.praza },
  floor: { joints: 0xd2bba2, paint: cobbles },
  shore: [[0, 0, 0xdcc7b0], [1.4, 0, 0xe8d6c0], [5, 0, 0xe3cfb8], [9.4, 0, 0xd8c1aa], [9.6, 0.02, 0xb58a83], [9.7, -2, 0x5b4460]],
  isWild: false,
  isWet: false,
  landmarks: [
    { width: 5.4, out: 5.2, build: bus },
    house(0xf0a58f, 3.4),
    house(0x8fc0c9, 4.4),
    { width: 3.6, out: 6, build: chapel },
    house(0xf3d27a, 3.4),
    { width: 6, out: 4.6, build: (shape, x, z) => bunting(shape, x, z, 5.4, 3) },
    house(0xb9a5dd, 4.4),
  ],
};

export const zones: WalledZones = [corredoira, praia, peirao, praza];
