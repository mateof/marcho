import { type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../maze/floorTextures';

interface Tufts {
  count: number;
  colours: readonly [string, string];
  height: number;
}

interface Puddles {
  count: number;
  radius: readonly [least: number, most: number];
  wide: number;
  flat: number;
  lean: number;
  color: string;
  shine?: string;
}

export function tufts(pen: Pen, chance: Chance, { count, colours, height }: Tufts): void {
  pen.lineWidth = 3;
  pen.lineCap = 'round';
  for (let index = 0; index < count; index++) {
    pen.strokeStyle = colours[chance() > 0.5 ? 0 : 1];
    const lean = (chance() - 0.5) * 8;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 14, (x, y) => {
      for (const side of [-1, 0, 1]) {
        pen.beginPath();
        pen.moveTo(x + side * 2, y);
        pen.lineTo(x + side * 6 + lean, y - height + Math.abs(side) * 3);
        pen.stroke();
      }
    });
  }
}

export function puddles(pen: Pen, chance: Chance, { count, radius: [least, most], wide, flat, lean, color, shine }: Puddles): void {
  for (let index = 0; index < count; index++) {
    const radius = least + chance() * (most - least);
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, radius * 1.6, (x, y) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.ellipse(x, y, radius * wide, radius * flat, lean, 0, FULL_TURN);
      pen.fill();
      if (!shine) return;
      pen.strokeStyle = shine;
      pen.lineWidth = 4;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.ellipse(x, y, radius * 1.15, radius * 0.4, lean, Math.PI * 1.1, Math.PI * 1.55);
      pen.stroke();
    });
  }
}

export function sandWaves(pen: Pen, chance: Chance, count: number, [shade, light]: readonly [string, string]): void {
  pen.lineCap = 'round';
  for (let index = 0; index < count; index++) {
    const base = ((index + 0.5) / count) * FLOOR_SIZE;
    const phase = chance() * FULL_TURN;
    for (const [shift, color] of [[0, shade], [5, light]] as const) {
      pen.strokeStyle = color;
      pen.lineWidth = 5;
      pen.beginPath();
      for (let x = -8; x <= FLOOR_SIZE + 8; x += 8) {
        const y = base + shift + Math.sin((x / FLOOR_SIZE) * FULL_TURN * 2 + phase) * 7 + Math.sin((x / FLOOR_SIZE) * FULL_TURN * 5 + phase * 2) * 2.5;
        if (x < 0) pen.moveTo(x, y);
        else pen.lineTo(x, y);
      }
      pen.stroke();
    }
  }
}

export const shadesOf = (chance: Chance, spread: number, [red, green, blue]: readonly [red: number, green: number, blue: number]) => (): string => {
  const tone = Math.floor(chance() * spread);
  return `rgb(${red + tone},${green + tone},${blue + tone})`;
};

export function slabRows(pen: Pen, chance: Chance, rows: number, toneOf: () => string): void {
  const tall = FLOOR_SIZE / rows;
  for (let row = 0; row < rows; row++) {
    const shares = Array.from({ length: 4 }, () => 0.7 + chance() * 0.6);
    const total = shares.reduce((sum, share) => sum + share, 0);
    let from = (row % 2) * 48;
    for (const share of shares) {
      const wide = (share / total) * FLOOR_SIZE;
      const tone = toneOf();
      everywhere(from, row * tall, wide, (x, y) => {
        pen.fillStyle = tone;
        pen.beginPath();
        pen.roundRect(x + 2.5, y + 2.5, wide - 5, tall - 5, 9);
        pen.fill();
      });
      from += wide;
    }
  }
}
