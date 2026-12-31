import { lookOf } from '../render/maps';
import type { MapChoice } from '../storage/profile';
import { element } from './dom';
import { DICE } from './drawings/dice';
import { sketch } from './drawings/sketch';

const MINIATURE = 64;

export function miniatureOf(map: MapChoice): SVGSVGElement {
  return sketch(map === 'random' ? DICE : lookOf(map).miniature, MINIATURE, MINIATURE);
}

export class Postcard {
  readonly root = element('div', { class: 'postcard', 'aria-hidden': 'true' });
  private shown: MapChoice | null = null;
  private hasFailed = false;

  forgetFailure(): void {
    if (this.hasFailed) this.shown = null;
  }

  show(map: MapChoice): void {
    if (map === this.shown) return;
    this.shown = map;
    this.hasFailed = false;
    if (map === 'random') {
      this.root.style.removeProperty('--ground');
      this.root.replaceChildren(miniatureOf(map));
      return;
    }
    const { postcard, zones } = lookOf(map);
    const picture = element('img', { alt: '', src: postcard });
    picture.addEventListener('error', () => {
      picture.remove();
      this.hasFailed = true;
    });
    this.root.style.setProperty('--ground', `#${zones[0].tones.wall.toString(16).padStart(6, '0')}`);
    this.root.replaceChildren(miniatureOf(map), picture);
  }
}
