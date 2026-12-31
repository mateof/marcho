export type PrintName = 'chest' | 'sign' | 'stripes' | 'sleeve' | 'collar' | 'cabbage' | 'plaid' | 'flowers' | 'burlap' | 'net' | 'knit' | 'straw' | 'moths' | 'mend';
export type Area = readonly [left: number, bottom: number, right: number, top: number];

export const PRINT_SIZE = 1024;

const cell = (column: number, row: number, across = 1, up = across): Area => {
  const inset = 0.004;
  return [column / 4 + inset, row / 4 + inset, (column + across) / 4 - inset, (row + up) / 4 - inset];
};

export const PRINTS: Record<PrintName, Area> = {
  chest: cell(0, 2, 2),
  stripes: cell(0.5, 0, 0.5, 1),
  mend: cell(0, 0, 0.5, 1),
  sleeve: cell(1, 0, 2, 1),
  collar: cell(0, 1, 0.5, 1),
  sign: cell(0.5, 1, 0.5, 1),
  cabbage: cell(3, 0),
  plaid: cell(2, 3),
  flowers: cell(3, 3),
  burlap: cell(2, 2),
  net: cell(3, 2),
  knit: cell(1, 1),
  straw: cell(2, 1),
  moths: cell(3, 1),
};

export function printed(name: PrintName, across = 1, up = 1): (u: number, v: number) => readonly [number, number] {
  const [left, bottom, right, top] = PRINTS[name];
  return (u, v) => [left + (right - left) * u * across, bottom + (top - bottom) * v * up];
}
