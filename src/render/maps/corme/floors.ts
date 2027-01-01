import { puddles, sandWaves, slabRows } from '../../kit/floors';
import { blotches, type Chance, everywhere, FLOOR_SIZE, type Pen } from '../../maze/floorTextures';

function cracks(pen: Pen, chance: Chance): void {
  pen.lineWidth = 2.5;
  pen.strokeStyle = 'rgba(150,148,146,.5)';
  for (let index = 0; index < 15; index++) {
    const bends = Array.from({ length: 4 }, () => (chance() - 0.5) * 30);
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 150, (x, y) => {
      pen.beginPath();
      pen.moveTo(x, y);
      bends.forEach((bend, step) => pen.lineTo(x + step * 24 + 20, y + bend));
      pen.stroke();
    });
  }
}

export function patchedCement(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(238,234,224,.5)', 'rgba(188,182,170,.24)'], 40, 30, 90);
  cracks(pen, chance);
}

export function wetQuay(pen: Pen, chance: Chance): void {
  slabRows(pen, chance, 4, () => {
    const tone = Math.floor(chance() * 16);
    return `rgb(${212 + tone},${226 + tone},${224 + tone})`;
  });
  puddles(pen, chance, { count: 8, radius: [22, 50], wide: 1.5, flat: 0.55, lean: -0.15, color: 'rgba(170,210,220,.5)', shine: 'rgba(255,255,255,.6)' });
}

export function bareRock(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(222,228,224,.55)', 'rgba(170,180,178,.3)'], 70, 22, 80);
  cracks(pen, chance);
  blotches(pen, chance, ['rgba(222,186,96,.45)', 'rgba(246,250,248,.7)'], 30, 3, 9);
}

export function softSand(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(252,234,196,.5)', 'rgba(220,188,134,.22)'], 42, 28, 88);
  sandWaves(pen, chance, 10, ['rgba(208,172,114,.34)', 'rgba(255,244,214,.6)']);
  blotches(pen, chance, ['#fff6de', '#d8b27a'], 60, 1.5, 3.6);
}
