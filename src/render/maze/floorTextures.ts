import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three';
import { nextRandom } from '../../sim/random';
import type { ZoneLooks } from '../maps';

export const FLOOR_SIZE = 512;
export const FULL_TURN = Math.PI * 2;

export type Pen = CanvasRenderingContext2D;
export type Chance = () => number;

const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export function everywhere(x: number, y: number, reach: number, draw: (x: number, y: number) => void): void {
  for (const across of [-FLOOR_SIZE, 0, FLOOR_SIZE]) {
    for (const up of [-FLOOR_SIZE, 0, FLOOR_SIZE]) {
      const [left, top] = [x + across, y + up];
      if (left > -reach && top > -reach && left < FLOOR_SIZE + reach && top < FLOOR_SIZE + reach) draw(left, top);
    }
  }
}

export function blotches(pen: Pen, chance: Chance, colours: readonly string[], count: number, smallest: number, largest: number): void {
  for (let index = 0; index < count; index++) {
    const radius = smallest + chance() * (largest - smallest);
    const flat = 0.6 + chance() * 0.4;
    const turn = chance() * Math.PI;
    pen.fillStyle = colours[Math.floor(chance() * colours.length)];
    everywhere(chance() * FLOOR_SIZE, chance() * FLOOR_SIZE, radius, (x, y) => {
      pen.beginPath();
      pen.ellipse(x, y, radius, radius * flat, turn, 0, FULL_TURN);
      pen.fill();
    });
  }
}

export function paintFloors(zones: ZoneLooks): DataArrayTexture {
  const pixels = new Uint8Array(FLOOR_SIZE * FLOOR_SIZE * 4 * zones.length);
  const canvas = document.createElement('canvas');
  canvas.width = FLOOR_SIZE;
  canvas.height = FLOOR_SIZE;
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('This browser cannot draw the floors');
  zones.forEach(({ floor }, layer) => {
    const random = { seed: 4021 + layer * 97 };
    pen.fillStyle = css(floor.joints);
    pen.fillRect(0, 0, FLOOR_SIZE, FLOOR_SIZE);
    floor.paint(pen, () => nextRandom(random));
    pixels.set(pen.getImageData(0, 0, FLOOR_SIZE, FLOOR_SIZE).data, layer * FLOOR_SIZE * FLOOR_SIZE * 4);
  });
  const texture = new DataArrayTexture(pixels, FLOOR_SIZE, FLOOR_SIZE, zones.length);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
