import { blotches, type Chance, everywhere, FLOOR_SIZE, FULL_TURN, type Pen } from '../../maze/floorTextures';

export function pressedSand(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(255,240,212,.5)', 'rgba(222,196,154,.26)'], 46, 26, 84);
  blotches(pen, chance, ['#e2cba2', '#fbeed2', '#d9c096'], 120, 1.5, 4.5);
  pen.lineCap = 'round';
  pen.lineWidth = 4;
  for (let index = 0; index < 12; index++) {
    const [bend, long] = [(chance() - 0.5) * 24, 40 + chance() * 50];
    pen.strokeStyle = 'rgba(205,178,134,.4)';
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 100, (x, y) => {
      pen.beginPath();
      pen.moveTo(x, y);
      pen.quadraticCurveTo(x + long / 2, y + bend, x + long, y);
      pen.stroke();
    });
  }
}

export function wetSlabs(pen: Pen, chance: Chance): void {
  const rows = 5;
  const tall = FLOOR_SIZE / rows;
  for (let row = 0; row < rows; row++) {
    const shares = Array.from({ length: 4 }, () => 0.7 + chance() * 0.6);
    const total = shares.reduce((sum, share) => sum + share, 0);
    let from = (row % 2) * 48;
    for (const share of shares) {
      const wide = (share / total) * FLOOR_SIZE;
      const tone = Math.floor(chance() * 18);
      everywhere(from, row * tall, wide, (x, y) => {
        pen.fillStyle = `rgb(${204 + tone},${222 + tone * 0.8},${219 + tone * 0.8})`;
        pen.beginPath();
        pen.roundRect(x + 2.5, y + 2.5, wide - 5, tall - 5, 9);
        pen.fill();
      });
      from += wide;
    }
  }
  for (let index = 0; index < 7; index++) {
    const radius = 24 + chance() * 32;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, radius * 1.6, (x, y) => {
      pen.fillStyle = 'rgba(178,218,222,.5)';
      pen.beginPath();
      pen.ellipse(x, y, radius * 1.4, radius * 0.6, -0.2, 0, FULL_TURN);
      pen.fill();
    });
  }
}

export function squareTiles(pen: Pen, chance: Chance): void {
  const count = 8;
  const wide = FLOOR_SIZE / count;
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      const tone = Math.floor(chance() * 10);
      const isRosy = (row + column) % 2 === 0;
      pen.fillStyle = isRosy ? `rgb(${238 + tone},${218 + tone},${214 + tone})` : `rgb(${244 + tone},${234 + tone},${228 + tone})`;
      pen.beginPath();
      pen.roundRect(column * wide + 1.5, row * wide + 1.5, wide - 3, wide - 3, 5);
      pen.fill();
    }
  }
  blotches(pen, chance, ['rgba(255,250,244,.22)', 'rgba(210,184,180,.12)'], 18, 40, 90);
}

export function troddenGrass(pen: Pen, chance: Chance): void {
  blotches(pen, chance, ['rgba(236,232,190,.5)', 'rgba(192,204,130,.28)', 'rgba(228,214,164,.4)'], 60, 22, 76);
  pen.lineWidth = 3;
  pen.lineCap = 'round';
  for (let index = 0; index < 64; index++) {
    pen.strokeStyle = chance() > 0.5 ? '#b3bf74' : '#c4cb86';
    const lean = (chance() - 0.5) * 8;
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 14, (x, y) => {
      for (const side of [-1, 0, 1]) {
        pen.beginPath();
        pen.moveTo(x + side * 2, y);
        pen.lineTo(x + side * 6 + lean, y - 9 + Math.abs(side) * 3);
        pen.stroke();
      }
    });
  }
  for (let index = 0; index < 14; index++) {
    const color = chance() > 0.4 ? '#fffdf2' : '#f6d765';
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, 6, (x, y) => {
      pen.fillStyle = color;
      pen.beginPath();
      pen.arc(x, y, 4, 0, FULL_TURN);
      pen.fill();
    });
  }
}
