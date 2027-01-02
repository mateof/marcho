import { tufts } from '../../kit/floors';
import { blotches, type Chance, type Pen } from '../../maze/floorTextures';

type Stain = readonly [colours: readonly [string, string], count: number, least: number, most: number];

const ground = (stains: readonly Stain[], grass: readonly [string, string], count: number) => (pen: Pen, chance: Chance): void => {
  for (const [colours, many, least, most] of stains) blotches(pen, chance, colours, many, least, most);
  tufts(pen, chance, { count, colours: grass, height: 10 });
};

export const hilltopGrass = ground([[['#dcec9c66', '#b8ce6e4d'], 60, 24, 80], [['#fffdf2', '#f3b7cf'], 10, 4, 7]], ['#a9c060', '#bdd078'], 80);
export const rampartEarth = ground([[['#ecd8b080', '#c4ac7e4d'], 46, 26, 86], [['#cbb58a', '#ebdcb8'], 46, 4, 10]], ['#b9b878', '#c9c58a'], 12);
export const troddenEarth = ground([[['#fff0d080', '#d6be9247'], 40, 30, 90]], ['#dcbf7c', '#fff0c4'], 40);
export const coarseSand = ground([[['#f4eee080', '#c4bcac4d'], 36, 26, 84], [['#c9bfac', '#f6f1e4'], 240, 1.5, 4]], ['#c3cfd0', '#fffaf0'], 4);
