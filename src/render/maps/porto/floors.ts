import { puddles, sandWaves, tufts } from '../../kit/floors';
import { blotches, type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../../maze/floorTextures';

export function earth(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(190,166,116,.28)', 'rgba(238,224,184,.4)', 'rgba(163,150,96,.16)'], 60, 20, 70);
  blotches(pen, chance, ['#c2ab78', '#ece0ba', '#b9a273'], 110, 2, 6);
  tufts(pen, chance, { count: 34, colours: ['#a9ab6a', '#b7b276'], height: 10 });
}

export function sand(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(240,205,154,.45)', 'rgba(205,155,98,.2)'], 40, 30, 90);
  sandWaves(pen, chance, 15, ['rgba(192,142,86,.42)', 'rgba(250,224,182,.55)']);
  blotches(pen, chance, ['#f6e3c4', '#c99a68'], 60, 1.5, 3.5);
  for (let index = 0; index < 7; index++) {
    const turn = chance() * FULL_TURN;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 14, (x, y) => {
      pen.fillStyle = '#f9ead2';
      pen.strokeStyle = '#d0a071';
      pen.lineWidth = 1.5;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.arc(x, y, 11, turn, turn + 1.7);
      pen.closePath();
      pen.fill();
      for (const rib of [0.35, 0.85, 1.35]) {
        pen.beginPath();
        pen.moveTo(x, y);
        pen.lineTo(x + Math.cos(turn + rib) * 10, y + Math.sin(turn + rib) * 10);
        pen.stroke();
      }
    });
  }
}

export function slabs(pen: Pen, chance: Chance): void {
  const rows = 6;
  const tall = FLOOR_SIZE / rows;
  for (let row = 0; row < rows; row++) {
    const columns = 4;
    const wide = FLOOR_SIZE / columns;
    const shift = row % 2 ? wide / 2 : 0;
    for (let column = 0; column < columns; column++) {
      const tone = 214 + Math.floor(chance() * 20);
      everywhere(column * wide + shift, row * tall, wide, (x, y) => {
        pen.fillStyle = `rgb(${tone - 2},${tone + 11},${tone + 10})`;
        pen.beginPath();
        pen.roundRect(x + 2.5, y + 2.5, wide - 5, tall - 5, 7);
        pen.fill();
      });
    }
  }
  puddles(pen, chance, { count: 9, radius: [26, 64], wide: 1.5, flat: 0.62, lean: 0.2, color: 'rgba(168,207,216,.5)', shine: 'rgba(255,255,255,.85)' });
}

export function cobbles(pen: Pen, chance: Chance): void {
  const step = FLOOR_SIZE / 8;
  const tones = ['#f1e5d4', '#e8d8c2', '#eee0cd', '#e2cfb8', '#f4eadb'];
  for (let row = -1; row <= 16; row++) {
    for (let column = -1; column <= 8; column++) {
      const x = column * step + (row % 2 ? step / 2 : 0);
      const y = row * (step / 2);
      for (let radius = step / 2; radius > 6; radius -= step / 6) {
        const stones = Math.max(3, Math.round(radius / 6));
        for (let stone = 0; stone < stones; stone++) {
          const from = Math.PI + (stone / stones) * Math.PI;
          pen.fillStyle = tones[(stone * 3 + ((row + 16) % 16) + ((column + 8) % 8) * 2 + Math.round(radius)) % tones.length];
          pen.beginPath();
          pen.arc(x, y, radius - 1, from + 0.04, from + Math.PI / stones - 0.04);
          pen.arc(x, y, radius - step / 6 + 1.5, from + Math.PI / stones - 0.06, from + 0.06, true);
          pen.closePath();
          pen.fill();
        }
      }
    }
  }
  blotches(pen, chance, ['rgba(214,190,166,.18)', 'rgba(255,250,240,.2)'], 24, 30, 80);
}
