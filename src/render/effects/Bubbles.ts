import type { BubbleId, Place } from '../../i18n/bubbles';
import type { GroundAt } from '../maze/ground';
import { CanvasTexture, Group, SRGBColorSpace, Sprite, SpriteMaterial } from 'three';

export type Speech = (id: BubbleId, place?: Place) => string;

const HEIGHT = 128;
const FONT = '800 58px system-ui, sans-serif';
const WORLD_HEIGHT = 1.05;
const LASTS = 1.7;
const FADES = 0.2;
const MOST_AT_ONCE = 2;

interface Bubble {
  sprite: Sprite;
  seconds: number;
  lasts: number;
  follow: () => { x: number; z: number };
  isHeld: () => boolean;
  speaker: string;
  isSmallTalk: boolean;
}

export interface SayOptions {
  lasts?: number;
  isHeld?: Bubble['isHeld'];
  arrow?: string;
  place?: Place;
  speaker?: string;
  isSmallTalk?: boolean;
}

export function drawBubble(text: string, paper = '#fff6e3'): CanvasTexture {
  const canvas = document.createElement('canvas');
  const pen = canvas.getContext('2d');
  if (!pen) throw new Error('This browser cannot draw the speech bubbles');
  pen.font = FONT;
  canvas.width = Math.ceil(pen.measureText(text).width) + 76;
  canvas.height = HEIGHT;
  pen.font = FONT;
  pen.fillStyle = paper;
  pen.strokeStyle = '#1b1230';
  pen.lineWidth = 9;
  pen.lineJoin = 'round';
  const [right, middle] = [canvas.width - 6, canvas.width / 2];
  pen.beginPath();
  pen.roundRect(6, 6, right - 6, 92, 34);
  pen.stroke();
  pen.fill();
  pen.beginPath();
  pen.moveTo(middle - 18, 97);
  pen.lineTo(middle, 121);
  pen.lineTo(middle + 18, 97);
  pen.stroke();
  pen.fill();
  pen.fillStyle = '#1b1230';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText(text, middle, 54);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export class Bubbles {
  readonly group = new Group();
  isStill = false;
  private readonly textures = new Map<string, CanvasTexture>();
  private bubbles: Bubble[] = [];

  constructor(
    private readonly speech: Speech | null,
    private readonly groundAt: GroundAt = () => 0,
  ) {}

  say(id: BubbleId, follow: Bubble['follow'], { lasts = LASTS, isHeld = () => false, arrow = '', place, speaker = id, isSmallTalk = false }: SayOptions = {}): boolean {
    const text = this.speech?.(id, place);
    if (!text || !this.makeRoom(speaker, isSmallTalk)) return false;
    const map = this.write(arrow ? `${text} ${arrow}` : text);
    const material = new SpriteMaterial({ map, depthTest: false, transparent: true });
    const sprite = new Sprite(material);
    const { width, height } = map.image as HTMLCanvasElement;
    sprite.scale.set((WORLD_HEIGHT * width) / height, WORLD_HEIGHT, 1);
    sprite.renderOrder = 20;
    this.group.add(sprite);
    this.bubbles.push({ sprite, seconds: 0, lasts, follow, isHeld, speaker, isSmallTalk });
    return true;
  }

  private makeRoom(speaker: string, isSmallTalk: boolean): boolean {
    const own = this.bubbles.find((bubble) => bubble.speaker === speaker);
    if (!own && this.bubbles.length < MOST_AT_ONCE) return true;
    if (isSmallTalk) return false;
    const [oldest] = this.bubbles;
    this.remove(own ?? this.bubbles.find((bubble) => bubble.isSmallTalk) ?? oldest);
    return true;
  }

  private remove(bubble: Bubble): void {
    bubble.sprite.removeFromParent();
    bubble.sprite.material.dispose();
    this.bubbles = this.bubbles.filter((other) => other !== bubble);
  }

  update(delta: number): void {
    this.bubbles = this.bubbles.filter((bubble) => {
      const { sprite, lasts, follow, isHeld } = bubble;
      bubble.seconds += delta;
      if (isHeld()) bubble.seconds = Math.min(bubble.seconds, lasts - FADES);
      if (bubble.seconds >= lasts) {
        sprite.removeFromParent();
        sprite.material.dispose();
        return false;
      }
      const { x, z } = follow();
      const grown = this.isStill ? 1 : Math.min(1, bubble.seconds * 7);
      const { width, height } = sprite.material.map?.image as HTMLCanvasElement;
      sprite.scale.set(((WORLD_HEIGHT * width) / height) * grown, WORLD_HEIGHT * grown, 1);
      sprite.position.set(x, this.groundAt(x, z) + 3.3, z);
      sprite.material.opacity = Math.min(1, (lasts - bubble.seconds) / FADES);
      return true;
    });
  }

  clear(): void {
    for (const { sprite } of this.bubbles) {
      sprite.removeFromParent();
      sprite.material.dispose();
    }
    this.bubbles = [];
  }

  dispose(): void {
    this.clear();
    for (const texture of this.textures.values()) texture.dispose();
    this.group.removeFromParent();
  }

  private write(text: string): CanvasTexture {
    const known = this.textures.get(text);
    if (known) return known;
    const texture = drawBubble(text);
    this.textures.set(text, texture);
    return texture;
  }
}
