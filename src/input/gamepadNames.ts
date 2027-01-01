import type { Bindings, PadAction } from './bindings';

export type GamepadFamily = 'xbox' | 'playstation' | 'deck';
export type PadShape = 'cross' | 'square' | 'triangle' | 'circle';
export type PadLabel = { text: string } | { shape: PadShape };

const VALVE = '28de';
const SONY = '054c';
const STEAM_CONTROLLERS_2015 = ['1102', '1142'];

function vendorAndProduct(id: string): [vendor: string, product: string] {
  const found =
    /vendor:\s*([0-9a-f]{1,4})\s+product:\s*([0-9a-f]{1,4})/i.exec(id) ?? /^([0-9a-f]{1,4})-([0-9a-f]{1,4})-/i.exec(id);
  const [vendor = '', product = ''] = (found?.slice(1) ?? []).map((part) => part.toLowerCase().padStart(4, '0'));
  return [vendor, product];
}

export function gamepadFamily(id: unknown): GamepadFamily {
  if (typeof id !== 'string') return 'xbox';
  const [vendor, product] = vendorAndProduct(id);
  if (/steam\s*deck/i.test(id) || (vendor === VALVE && !STEAM_CONTROLLERS_2015.includes(product))) return 'deck';
  if (vendor === SONY || /playstation|dual\s*sense|dual\s*shock|\bps[2-5]\b/i.test(id)) return 'playstation';
  return 'xbox';
}

const text = (name: string): PadLabel => ({ text: name });
const shape = (name: PadShape): PadLabel => ({ shape: name });

export const PAD_LABELS: Record<GamepadFamily, Partial<Record<PadAction, readonly PadLabel[]>>> = {
  xbox: {
    jump: [text('A'), text('RB')],
    act: [text('X'), text('LB')],
    item: [text('Y')],
    pause: [text('Start')],
    accept: [text('A')],
    back: [text('B')],
  },
  playstation: {
    jump: [shape('cross'), text('R1')],
    act: [shape('square'), text('L1')],
    item: [shape('triangle')],
    pause: [text('Options')],
    accept: [shape('cross')],
    back: [shape('circle')],
  },
  deck: {
    jump: [text('A'), text('R1')],
    act: [text('X'), text('L1')],
    item: [text('Y')],
    pause: [text('Menu')],
    accept: [text('A')],
    back: [text('B')],
  },
};

export function gamepadName(id: string): string {
  const name = id
    .replace(/\(.*$/, '')
    .replace(/^[0-9a-f]{1,4}-[0-9a-f]{1,4}-/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return name.length > 40 ? `${name.slice(0, 39).trim()}…` : name;
}

export function labelsInUse(family: GamepadFamily, bindings: Bindings | null, action: PadAction): readonly PadLabel[] {
  if (bindings && !bindings[action]) return [];
  const labels = PAD_LABELS[family][action] ?? [];
  return bindings ? labels.slice(0, 1) : labels;
}
