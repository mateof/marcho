import { puddles, sandWaves, slabRows, tufts } from '../../kit/floors';
import { blotches, type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../../maze/floorTextures';

export function paleGranite(pen: Pen, chance: Chance): void {
  slabRows(pen, chance, 6, () => {
    const tone = Math.floor(chance() * 16);
    return `rgb(${212 + tone},${219 + tone},${222 + tone})`;
  });
  blotches(pen, chance, ['rgba(120,132,148,.28)', 'rgba(255,255,255,.5)'], 150, 1, 2.6);
  puddles(pen, chance, { count: 4, radius: [22, 46], wide: 1.5, flat: 0.55, lean: -0.15, color: 'rgba(168,207,222,.34)' });
}

export function oldSlabs(pen: Pen, chance: Chance): void {
  slabRows(pen, chance, 4, () => {
    const tone = Math.floor(chance() * 20);
    return `rgb(${226 + tone},${216 + tone},${196 + tone})`;
  });
  blotches(pen, chance, ['rgba(190,170,136,.2)', 'rgba(255,248,232,.3)'], 26, 24, 70);
  tufts(pen, chance, { count: 12, colours: ['#a9b27c', '#bcc291'], height: 7 });
}

export function seaGrass(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(232,236,180,.5)', 'rgba(188,204,126,.3)', 'rgba(206,218,146,.45)'], 64, 22, 78);
  tufts(pen, chance, { count: 74, colours: ['#a8b868', '#bccb80'], height: 10 });
  for (let index = 0; index < 16; index++) {
    const color = chance() > 0.5 ? '#f6d04a' : '#fffdf2';
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 6, (x, y) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(x, y, 3.6, 0, FULL_TURN);
      pen.fill();
    });
  }
}

export function blownSand(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(250,228,184,.5)', 'rgba(216,180,122,.2)'], 40, 30, 90);
  sandWaves(pen, chance, 13, ['rgba(206,166,104,.36)', 'rgba(255,240,206,.6)']);
  blotches(pen, chance, ['#fff3d6', '#d6ab6c'], 70, 1.5, 3.4);
}
