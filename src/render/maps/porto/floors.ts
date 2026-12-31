import { blotches, type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../../maze/floorTextures';

export function earth(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(190,166,116,.28)', 'rgba(238,224,184,.4)', 'rgba(163,150,96,.16)'], 60, 20, 70);
  blotches(pen, chance, ['#c2ab78', '#ece0ba', '#b9a273'], 110, 2, 6);
  pen.lineWidth = 3;
  pen.lineCap = 'round';
  for (let index = 0; index < 34; index++) {
    pen.strokeStyle = chance() > 0.5 ? '#a9ab6a' : '#b7b276';
    const lean = (chance() - 0.5) * 8;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 14, (x, y) => {
      for (const side of [-1, 0, 1]) {
        pen.beginPath();
        pen.moveTo(x + side * 2, y);
        pen.lineTo(x + side * 6 + lean, y - 10 + Math.abs(side) * 3);
        pen.stroke();
      }
    });
  }
}

export function sand(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(240,205,154,.45)', 'rgba(205,155,98,.2)'], 40, 30, 90);
  pen.lineCap = 'round';
  const waves = 15;
  for (let index = 0; index < waves; index++) {
    const base = ((index + 0.5) / waves) * FLOOR_SIZE;
    const phase = chance() * FULL_TURN;
    for (const [shift, color] of [[0, 'rgba(192,142,86,.42)'], [5, 'rgba(250,224,182,.55)']] as const) {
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
  for (let index = 0; index < 9; index++) {
    const radius = 26 + chance() * 38;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, radius * 1.6, (x, y) => {
      pen.fillStyle = 'rgba(168,207,216,.5)';
      pen.beginPath();
      pen.ellipse(x, y, radius * 1.5, radius * 0.62, 0.2, 0, FULL_TURN);
      pen.fill();
      pen.strokeStyle = 'rgba(255,255,255,.85)';
      pen.lineWidth = 4;
      pen.lineCap = 'round';
      pen.beginPath();
      pen.ellipse(x, y, radius * 1.15, radius * 0.4, 0.2, Math.PI * 1.1, Math.PI * 1.55);
      pen.stroke();
    });
  }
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
