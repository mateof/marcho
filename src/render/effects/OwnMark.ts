import { Sprite, SpriteMaterial } from 'three';
import { Owned } from '../core/Owned';
import { PLAYER_COLOURS } from '../core/palette';
import { drawBubble } from './Bubbles';

const LEAST_PIXELS = 40;
const MOST_PIXELS = 60;
const SHARE_OF_SCREEN = 0.09;
const ABOVE_HEAD = 2.4;
const TIP = 0.06;

export function markPixels(width: number, height: number): number {
  return Math.min(MOST_PIXELS, Math.max(LEAST_PIXELS, Math.min(width, height) * SHARE_OF_SCREEN));
}

export class OwnMark {
  readonly sprite: Sprite;
  private readonly owned = new Owned();
  private readonly wide: number;

  constructor(text: string, seat = 0) {
    const map = this.owned.keep(drawBubble(text, `#${PLAYER_COLOURS[seat % PLAYER_COLOURS.length].toString(16).padStart(6, '0')}`));
    const { width, height } = map.image as HTMLCanvasElement;
    this.wide = width / height;
    this.sprite = new Sprite(this.owned.keep(new SpriteMaterial({ map, depthTest: false, transparent: true })));
    this.sprite.center.set(0.5, TIP);
    this.sprite.renderOrder = 21;
    this.sprite.visible = false;
  }

  update({ x, z }: { x: number; z: number }, tall: number, ground = 0): void {
    this.sprite.position.set(x, ground + ABOVE_HEAD, z);
    this.sprite.scale.set(tall * this.wide, tall, 1);
  }

  dispose(): void {
    this.sprite.removeFromParent();
    this.owned.dispose();
  }
}
