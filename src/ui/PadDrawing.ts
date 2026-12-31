import type { PadAction } from '../input/bindings';

type Piece = 'lt' | 'rt' | 'shoulders' | 'stick' | 'stick-left' | 'stick-right' | 'stick-up' | 'stick-down' | 'cross' | 'cross-left' | 'cross-right' | 'cross-up' | 'cross-down' | 'a' | 'b' | 'x' | 'y' | 'start';

const SHAPES: readonly [piece: Piece | 'body' | 'grip', path: string][] = [
  ['lt', 'M46 34V20q0-14 15-14h13q8 0 8 8v20z'],
  ['rt', 'M194 34V20q0-14-15-14h-13q-8 0-8 8v20z'],
  ['shoulders', 'M38 48q2-10 14-10h32q6 0 6 6v4zM202 48q-2-10-14-10h-32q-6 0-6 6v4z'],
  [
    'body',
    'M62 46h116q26 0 34 26l14 50q6 30-14 34-14 2-24-16l-12-18q-4-6-12-6H76q-8 0-12 6l-12 18q-10 18-24 16-20-4-14-34l14-50q8-26 34-26z',
  ],
  ['stick', 'M54 78a20 20 0 1 0 40 0 20 20 0 1 0-40 0z'],
  ['stick-left', 'M69 69v18l-11-9z'],
  ['stick-right', 'M79 69v18l11-9z'],
  ['stick-up', 'M65 73h18l-9-11z'],
  ['stick-down', 'M65 83h18l-9 11z'],
  ['cross', 'M95 92h10v9h9v10h-9v9H95v-9h-9v-10h9z'],
  ['cross-left', 'M86 101h10v10H86z'],
  ['cross-right', 'M104 101h10v10h-10z'],
  ['cross-up', 'M95 92h10v10H95z'],
  ['cross-down', 'M95 110h10v10H95z'],
  ['start', 'M128 70h16q4 0 4 4t-4 4h-16q-4 0-4-4t4-4z'],
  ['y', 'M174 66a9 9 0 1 0 18 0 9 9 0 1 0-18 0z'],
  ['x', 'M156 84a9 9 0 1 0 18 0 9 9 0 1 0-18 0z'],
  ['b', 'M192 84a9 9 0 1 0 18 0 9 9 0 1 0-18 0z'],
  ['a', 'M174 102a9 9 0 1 0 18 0 9 9 0 1 0-18 0z'],
];

const PIECES: Record<PadAction, readonly Piece[]> = {
  up: ['stick-up', 'cross-up'],
  down: ['stick-down', 'cross-down'],
  left: ['stick-left', 'cross-left'],
  right: ['stick-right', 'cross-right'],
  jump: ['a'],
  act: ['x'],
  item: ['y'],
  pause: ['start'],
  accept: ['a'],
  back: ['b'],
};

const SVG = 'http://www.w3.org/2000/svg';

export class PadDrawing {
  readonly root = document.createElementNS(SVG, 'svg');
  private readonly nodes = new Map<string, SVGElement>();

  constructor() {
    this.root.setAttribute('viewBox', '0 0 240 162');
    this.root.setAttribute('class', 'pad-drawing');
    this.root.setAttribute('aria-hidden', 'true');
    for (const [piece, path] of SHAPES) {
      const node = document.createElementNS(SVG, 'path');
      node.setAttribute('d', path);
      node.setAttribute('class', `piece piece-${piece}`);
      this.nodes.set(piece, node);
      this.root.append(node);
    }
  }

  ask(action: PadAction | null): void {
    this.mark('asked', action ? PIECES[action] : []);
  }

  light(actions: readonly PadAction[]): void {
    this.mark('lit', actions.flatMap((action) => PIECES[action]));
  }

  private mark(name: string, pieces: readonly string[]): void {
    for (const [piece, node] of this.nodes) node.classList.toggle(name, pieces.includes(piece));
  }
}
