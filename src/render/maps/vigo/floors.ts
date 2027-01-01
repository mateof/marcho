import { puddles, slabRows, tufts } from '../../kit/floors';
import { blotches, type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../../maze/floorTextures';

const grey = (chance: Chance, spread: number, [red, green, blue]: readonly [number, number, number]) => (): string => {
  const tone = Math.floor(chance() * spread);
  return `rgb(${red + tone},${green + tone},${blue + tone})`;
};

export function wornSlabs(pen: Pen, chance: Chance): void {
  slabRows(pen, chance, 5, grey(chance, 18, [217, 208, 191]));
  blotches(pen, chance, ['rgba(176,160,136,.2)', 'rgba(255,248,232,.32)'], 30, 20, 60);
  puddles(pen, chance, { count: 3, radius: [20, 38], wide: 1.5, flat: 0.5, lean: 0.1, color: 'rgba(168,196,222,.32)' });
}

export function pavingTiles(pen: Pen, chance: Chance): void {
  const side = FLOOR_SIZE / 8;
  const toneOf = grey(chance, 12, [228, 219, 204]);
  for (let tile = 0; tile < 64; tile++) {
    const [x, y] = [(tile % 8) * side, Math.floor(tile / 8) * side];
    pen.fillStyle = toneOf();
    pen.fillRect(x + 2, y + 2, side - 4, side - 4);
    pen.strokeStyle = 'rgba(190,176,152,.5)';
    pen.lineWidth = 3;
    pen.strokeRect(x + side * 0.28, y + side * 0.28, side * 0.44, side * 0.44);
  }
  blotches(pen, chance, ['rgba(255,252,240,.3)'], 20, 20, 56);
}

export function concrete(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(226,236,238,.5)', 'rgba(184,198,202,.24)'], 44, 26, 80);
  pen.fillStyle = 'rgba(150,168,176,.5)';
  for (const at of [0, FLOOR_SIZE / 2]) {
    pen.fillRect(at - 3, 0, 6, FLOOR_SIZE);
    pen.fillRect(0, at - 3, FLOOR_SIZE, 6);
  }
  blotches(pen, chance, ['rgba(120,138,150,.3)', 'rgba(255,255,255,.5)'], 110, 1, 2.8);
  puddles(pen, chance, { count: 4, radius: [22, 44], wide: 1.4, flat: 0.55, lean: -0.1, color: 'rgba(160,200,222,.34)', shine: 'rgba(255,255,255,.5)' });
}

export function hillGrass(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(232,234,182,.5)', 'rgba(192,206,130,.3)', 'rgba(210,216,150,.45)'], 60, 22, 78);
  tufts(pen, chance, { count: 70, colours: ['#a9b76c', '#bfca84'], height: 10 });
  for (let daisy = 0; daisy < 14; daisy++) {
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 8, (x, y) => {
      for (const [radius, color] of [[5, '#fffdf2'], [2, '#f0b84a']] as const) {
        pen.fillStyle = color;
        pen.beginPath();
        pen.arc(x, y, radius, 0, FULL_TURN);
        pen.fill();
      }
    });
  }
}
