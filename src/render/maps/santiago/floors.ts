import { puddles, slabRows } from '../../kit/floors';
import { blotches, type Chance, FLOOR_SIZE, type Pen } from '../../maze/floorTextures';

type Tone = readonly [red: number, green: number, blue: number];

const WET = { radius: [24, 52], wide: 1.5, flat: 0.5, lean: 0.08, shine: 'rgba(255,255,255,.7)' } as const;

const wetSlabs = (rows: number, [red, green, blue]: Tone, pools: number, sky: string) => (pen: Pen, chance: Chance): void => {
  slabRows(pen, chance, rows, () => {
    const tone = Math.floor(chance() * 18);
    return `rgb(${red + tone},${green + tone},${blue + tone})`;
  });
  blotches(pen, chance, ['rgba(255,214,150,.3)', 'rgba(255,255,255,.3)'], 18, 18, 52);
  puddles(pen, chance, { ...WET, count: pools, color: sky });
  puddles(pen, chance, { ...WET, radius: [10, 20], count: pools, color: 'rgba(255,205,130,.5)', shine: 'rgba(255,244,214,.8)' });
};

export const arcadeSlabs = wetSlabs(5, [200, 206, 218], 5, 'rgba(150,170,214,.38)');
export const squareSlabs = wetSlabs(4, [224, 214, 196], 4, 'rgba(170,184,220,.36)');
export const marketSlabs = wetSlabs(6, [222, 216, 212], 4, 'rgba(160,186,212,.36)');

export function gravel(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(246,232,196,.6)', 'rgba(214,192,148,.3)'], 46, 24, 76);
  blotches(pen, chance, ['rgba(176,150,112,.45)', 'rgba(255,250,232,.8)'], FLOOR_SIZE / 2, 1.5, 4);
  blotches(pen, chance, ['#f08fa8', '#fdf0f2', '#d9546f'], 26, 4, 7);
  puddles(pen, chance, { ...WET, count: 3, color: 'rgba(168,186,214,.4)' });
}
