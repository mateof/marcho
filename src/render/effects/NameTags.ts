import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial, Vector3 } from 'three';
import type { CameraRig } from '../CameraRig';
import { Owned } from '../core/Owned';
import { PLAYER_COLOURS } from '../core/palette';
import type { Vision } from '../core/Vision';
import type { GroundAt } from '../maze/ground';

const HEIGHT = 64;
const FONT = '700 38px system-ui, sans-serif';
const PIXELS = 26;
const ABOVE_HEAD = 2.5;
const SHAPE = 17;
const SHAPES: readonly ((pen: CanvasRenderingContext2D, x: number, y: number) => void)[] = [
  (pen, x, y) => {
    pen.moveTo(x, y - SHAPE);
    pen.lineTo(x + SHAPE, y + SHAPE * 0.8);
    pen.lineTo(x - SHAPE, y + SHAPE * 0.8);
  },
  (pen, x, y) => pen.arc(x, y, SHAPE * 0.95, 0, Math.PI * 2),
  (pen, x, y) => pen.rect(x - SHAPE * 0.85, y - SHAPE * 0.85, SHAPE * 1.7, SHAPE * 1.7),
  (pen, x, y) => {
    pen.moveTo(x, y - SHAPE * 1.15);
    pen.lineTo(x + SHAPE * 1.15, y);
    pen.lineTo(x, y + SHAPE * 1.15);
    pen.lineTo(x - SHAPE * 1.15, y);
  },
];

export interface ScreenTag {
  x: number;
  y: number;
  width: number;
}

export function crowdedTags(tags: readonly ScreenTag[], tall: number): boolean[] {
  return tags.map((tag, index) => tags.some((other, place) => place !== index && Math.abs(tag.x - other.x) < (tag.width + other.width) / 2 && Math.abs(tag.y - other.y) < tall));
}

function drawTag(seat: number, name: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the names');
  pen.font = FONT;
  canvas.width = HEIGHT + (name ? Math.ceil(pen.measureText(name).width) + 14 : 0);
  canvas.height = HEIGHT;
  pen.font = FONT;
  pen.fillStyle = '#1b1230d9';
  pen.beginPath();
  pen.roundRect(0, 0, canvas.width, HEIGHT, 20);
  pen.fill();
  pen.fillStyle = `#${PLAYER_COLOURS[seat % PLAYER_COLOURS.length].toString(16).padStart(6, '0')}`;
  pen.beginPath();
  SHAPES[seat % SHAPES.length](pen, HEIGHT / 2, HEIGHT / 2);
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#fff6e3';
  pen.textBaseline = 'middle';
  pen.fillText(name, HEIGHT - 4, HEIGHT / 2 + 2);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

interface Tag {
  seat: number;
  sprite: Sprite;
  full: CanvasTexture;
  short: CanvasTexture;
}

const widthOf = ({ image }: CanvasTexture): number => (image as HTMLCanvasElement).width / HEIGHT;

export class NameTags {
  readonly group = new Group();
  private readonly owned = new Owned();
  private readonly tags: readonly Tag[];
  private readonly spot = new Vector3();

  constructor(
    names: readonly (string | null)[],
    own: number,
    private readonly vision: Vision,
    private readonly groundAt: GroundAt,
  ) {
    this.tags = names.flatMap((name, seat) => {
      if (seat === own) return [];
      const short = this.owned.keep(drawTag(seat, ''));
      const full = name === null ? short : this.owned.keep(drawTag(seat, name));
      const sprite = new Sprite(this.owned.keep(new SpriteMaterial({ map: full, transparent: true, depthWrite: false })));
      sprite.center.set(0.5, 0);
      sprite.renderOrder = 19;
      this.group.add(sprite);
      return [{ seat, sprite, full, short }];
    });
  }

  update(places: readonly { x: number; z: number; height: number }[], { camera, size: [width, height], unitsPerPixel }: CameraRig): void {
    const shown = this.tags.filter(({ seat, sprite }) => {
      const { x, z, height: above } = places[seat];
      sprite.visible = this.vision.sees(x, z);
      sprite.position.set(x, this.groundAt(x, z) + above + ABOVE_HEAD, z);
      return sprite.visible;
    });
    const onScreen = shown.map(({ sprite, full }): ScreenTag => {
      const { x, y } = this.spot.copy(sprite.position).project(camera);
      return { x: (x * width) / 2, y: (y * height) / 2, width: widthOf(full) * PIXELS };
    });
    const crowded = crowdedTags(onScreen, PIXELS);
    const tall = PIXELS * unitsPerPixel;
    shown.forEach(({ sprite, full, short }, index) => {
      const map = crowded[index] ? short : full;
      sprite.material.map = map;
      sprite.scale.set(tall * widthOf(map), tall, 1);
    });
  }

  dispose(): void {
    this.group.removeFromParent();
    this.owned.dispose();
  }
}
